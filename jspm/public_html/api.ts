import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE',
  'Access-Control-Max-Age': '86400',
}

// ========================================================================
// The FAST2SMS credentials are now fetched dynamically from the database 
// per institute, configurable via the Admin Panel -> API Settings.
// ========================================================================
const FAST2SMS_URL = 'https://www.fast2sms.com/dev/whatsapp';

const RANK_MAP: Record<string, number> = {
  'SUPERADMIN': 1,
  'TRUSTEE': 2,
  'PRINCIPAL': 3,
  'DEAN': 3,
  'VICE_PRINCIPAL': 4,
  'ADMIN': 5,
  'HOD': 5,
  'STAFF_MANAGER': 6,
  'TEACHER': 7,
  'ACCOUNTANT': 7,
  'CASHIER': 7,
  'LIBRARY_MANAGER': 7,
  'LIBRARY_CLERK': 8,
  'STUDENT': 9
}

async function getCaller(supabaseAdmin: any, authHeader: string) {
  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token)
  if (userError || !user) throw new Error('Unauthorized: ' + (userError?.message || 'No user session found.'))

  const { data: context, error: contextError } = await supabaseAdmin.rpc('get_caller_context', { p_auth_user_id: user.id })
  
  if (contextError) {
    throw new Error(contextError.message || 'Failed to determine caller context')
  }

  return {
    profileId: context.profileId,
    rank: context.rank,
    role: context.role,
    instituteIds: context.instituteIds || [],
    departmentIds: context.departmentIds || []
  }
}

async function logAudit(supabaseAdmin: any, table: string, recordId: any, action: string, performedBy: string, details: any) {
  try {
    const payloads = Array.isArray(details) ? details : [details];
    const inserts = payloads.map((item, index) => {
      const safeDetails = { ...item };
      if (safeDetails.password) delete safeDetails.password;
      return {
        table_name: table,
        record_id: Array.isArray(recordId) ? (recordId[index] || 'bulk_item') : recordId,
        action: action,
        new_data: safeDetails,
        performed_by: performedBy
      };
    });
    await supabaseAdmin.from('audit_logs').insert(inserts);
  } catch (e) {
    console.error('Audit log failed:', e.message)
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function canPerform(action: string, caller: any, data: any): boolean {
  if (caller.role === 'SUPERADMIN') return true

  if (data.institute_id && !caller.instituteIds.includes(data.institute_id)) {
    throw new Error('Forbidden: You can only operate within your assigned Institute.')
  }

  if (['create_institute', 'create_academic_year'].includes(action)) {
    throw new Error('Forbidden: Only Superadmin can create Institutes or Academic Years.')
  }

  if (action === 'create_department') {
    if (!['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) {
      throw new Error('Forbidden: Only Trustee, Principal, or Vice Principal can create Departments.')
    }
    return true
  }

  if (['create_user', 'update_user', 'delete_user', 'restore_user', 'reset_password', 'change_email', 'admin_update_profile_and_password'].includes(action)) {
    if (action === 'create_user') {
      const targetRank = RANK_MAP[data.role] || 99
      if (targetRank <= caller.rank) {
        throw new Error(`Forbidden: You cannot create a user with role '${data.role}' (same or higher rank).`)
      }
      if (['ADMIN', 'HOD'].includes(caller.role) && !['TEACHER', 'STUDENT'].includes(data.role)) {
        throw new Error(`Forbidden: ${caller.role} can only create TEACHER or STUDENT accounts.`)
      }
    }
    if (['ADMIN', 'HOD'].includes(caller.role)) {
      if (action !== 'create_user' && action !== 'admin_update_profile_and_password') {
        if (!data.department_id) throw new Error('Missing department context for Admin/HOD.')
        if (!caller.departmentIds.includes(data.department_id)) {
          throw new Error('Forbidden: You can only manage users within your assigned departments.')
        }
      }
      return true
    }
    if (['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) return true
    throw new Error('Forbidden: You are not allowed to manage users.')
  }

  if (['assign_role', 'assign_department', 'assign_principal'].includes(action)) {
    if (['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) return true
    throw new Error('Forbidden: Only Trustee, Principal, or Vice Principal can assign roles/departments.')
  }

  if (['create_class', 'create_semester', 'create_batch', 'create_subject', 'create_syllabus_unit', 'create_syllabus_topic'].includes(action)) {
    if (['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) return true
    if (['ADMIN', 'HOD'].includes(caller.role)) {
      const deptId = data.department_id
      if (deptId && !caller.departmentIds.includes(deptId)) {
        throw new Error('Forbidden: You can only create data within your assigned departments.')
      }
      return true
    }
    throw new Error('Forbidden: You are not allowed to create academic data.')
  }

  if (['assign_teacher', 'enrol_student', 'reassign_roll_numbers', 'promote_students'].includes(action)) {
    if (['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) return true
    if (['ADMIN', 'HOD'].includes(caller.role)) return true
    throw new Error('Forbidden: You are not allowed to assign teachers or enrol students.')
  }

  if (['toggle_topic_completion', 'save_syllabus_unit_progress'].includes(action)) {
    if (['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL', 'ADMIN', 'HOD', 'TEACHER'].includes(caller.role)) return true
    throw new Error('Forbidden: You are not allowed to update syllabus topic completion.')
  }

  if (['mark_attendance', 'mark_attendance_batch', 'update_attendance', 'delete_attendance_session', 'log_syllabus_progress', 'delete_progress', 'toggle_topic_completion', 'create_study_material', 'update_study_material', 'delete_study_material', 'create_video', 'update_video', 'delete_video', 'create_assignment', 'update_assignment', 'delete_assignment', 'mark_assignment_completed', 'mark_assignment_pending'].includes(action)) {
    if (caller.role === 'TEACHER') return true
    throw new Error('Forbidden: Only the assigned teacher can perform this action.')
  }

  if (['submit_feedback', 'get_student_assignments'].includes(action)) {
    if (caller.role === 'STUDENT') return true
    throw new Error('Forbidden: Only students can perform this action.')
  }

  if (['create_notice', 'delete_notice'].includes(action)) {
    if (['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) return true
    if (['ADMIN', 'HOD'].includes(caller.role)) {
      const targetDepts = data.target_departments || []
      if (targetDepts.length > 0 && targetDepts.some(d => !caller.departmentIds.includes(d))) {
        throw new Error('Forbidden: You can only target your assigned departments.')
      }
      return true
    }
    throw new Error('Forbidden: You are not allowed to create notices.')
  }

  if (['soft_delete_record', 'delete_record', 'update_record', 'restore_record', 'list_deleted_records', 'update_enrolment', 'update_advanced_enrolment', 'bulk_assign_batch', 'bulk_assign_subjects'].includes(action)) {
    return true
  }

  if (['delete_department_assignment', 'delete_teacher_assignment', 'delete_student_enrolment', 'delete_staff_admission', 'delete_student_admission'].includes(action)) {
    return true
  }

  if (['bulk_import_admissions', 'bulk_import_enrolments'].includes(action)) {
    if (['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) return true
    if (['ADMIN', 'HOD'].includes(caller.role)) {
      if (!data.department_id) throw new Error('Department ID required for bulk import by Admin/HOD.')
      if (!caller.departmentIds.includes(data.department_id)) {
        throw new Error('Forbidden: Bulk import department not in your assigned departments.')
      }
      return true
    }
    throw new Error('Forbidden: You are not allowed to perform bulk imports.')
  }

  if (['get_class_report', 'get_student_report', 'generate_report', 'get_institute_stats', 'get_daily_attendance', 'send_absentee_whatsapp'].includes(action)) {
    if (caller.role === 'SUPERADMIN' || ['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL', 'ADMIN', 'HOD'].includes(caller.role)) return true
    if (caller.role === 'TEACHER' && ['get_class_report', 'get_student_report'].includes(action)) return true
    if (caller.role === 'STUDENT' && action === 'get_student_report') return true
    throw new Error('Forbidden: You do not have permission to access this report.')
  }



  if (['refresh_materialized_views', 'cleanup_report_cache'].includes(action)) {
    if (caller.role === 'SUPERADMIN') return true
    throw new Error('Forbidden: Only Superadmin can run maintenance tasks.')
  }

  if (action === 'upsert_institute_settings') {
    if (['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) return true
    throw new Error('Forbidden: Only Superadmin, Trustee, or Principal can manage API settings.')
  }

  if (['manage_inventory_items'].includes(action)) {
    if (['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL', 'ACCOUNTANT'].includes(caller.role)) return true
    throw new Error('Forbidden: Only authorized roles can manage inventory items.')
  }

  if (['create_requisition', 'update_requisition'].includes(action)) {
    if (['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL', 'ACCOUNTANT'].includes(caller.role)) return true
    if (['HOD'].includes(caller.role)) {
      if (data.department_id && !caller.departmentIds.includes(data.department_id)) {
        throw new Error('Forbidden: You can only create requisitions for your assigned departments.')
      }
      return true
    }
    throw new Error('Forbidden: You are not allowed to create or update requisitions.')
  }

  if (['approve_requisition'].includes(action)) {
    if (['SUPERADMIN', 'TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL', 'ACCOUNTANT'].includes(caller.role)) return true
    if (['HOD'].includes(caller.role)) {
      if (data.department_id && !caller.departmentIds.includes(data.department_id)) {
        throw new Error('Forbidden: You can only approve requisitions for your assigned departments.')
      }
      return true
    }
    throw new Error('Forbidden: You are not allowed to approve requisitions.')
  }

  throw new Error(`Forbidden: You are not allowed to perform action '${action}'.`)
}

const handlers: Record<string, (supabaseAdmin: any, data: any, caller: any) => Promise<any>> = {}

// ========================================================================
// MASTER DATA HANDLERS
// ========================================================================
handlers.create_institute = async (supabaseAdmin, data) => {
  const payloads = Array.isArray(data) ? data : [data]
  const inserts = payloads.map(d => ({
    institute_name: d.institute_name, institute_code: d.institute_code, institute_type: d.institute_type, 
    email: d.email, phone: d.phone, website: d.website, address: d.address, city: d.city, state: d.state, 
    country: d.country, pincode: d.pincode, aicte_code: d.aicte_code
  }))

  const { data: result, error } = await supabaseAdmin.from('institutes').insert(inserts).select()
  if (error) throw error
  return Array.isArray(data) ? result : result[0]
}

handlers.create_academic_year = async (supabaseAdmin, data) => {
  const payloads = Array.isArray(data) ? data : [data]
  const inserts = payloads.map(d => ({
    institute_id: d.institute_id, year_name: d.year_name, start_date: d.start_date, end_date: d.end_date, is_current: d.is_current
  }))

  for (const ins of inserts) {
    if (ins.is_current && ins.institute_id) {
      await supabaseAdmin.from('academic_years').update({ is_current: false }).eq('institute_id', ins.institute_id)
    }
  }
  const { data: result, error } = await supabaseAdmin.from('academic_years').insert(inserts).select()
  if (error) throw error
  return Array.isArray(data) ? result : result[0]
}

handlers.create_department = async (supabaseAdmin, data) => {
  const payloads = Array.isArray(data) ? data : [data]
  const inserts = payloads.map(d => ({
    institute_id: d.institute_id, academic_year_id: d.academic_year_id, department_name: d.department_name, department_code: d.department_code
  }))

  const { data: result, error } = await supabaseAdmin.from('departments').insert(inserts).select()
  if (error) throw error
  return Array.isArray(data) ? result : result[0]
}

handlers.create_class = async (supabaseAdmin, data) => {
  const payloads = Array.isArray(data) ? data : [data]
  const inserts = payloads.map(d => ({
    institute_id: d.institute_id, department_id: d.department_id, class_name: d.class_name
  }))

  const { data: result, error } = await supabaseAdmin.from('classes').insert(inserts).select()
  if (error) throw error
  return Array.isArray(data) ? result : result[0]
}

handlers.create_semester = async (supabaseAdmin, data) => {
  const payloads = Array.isArray(data) ? data : [data]
  const inserts = payloads.map(d => ({
    institute_id: d.institute_id, class_id: d.class_id, semester_name: d.semester_name, semester_number: d.semester_number, start_date: d.start_date || null, end_date: d.end_date || null, is_current: d.is_current !== undefined ? !!d.is_current : (d.semester_number % 2 === 1)
  }))

  for (const ins of inserts) {
    if (ins.is_current && ins.class_id) {
      await supabaseAdmin.from('semesters').update({ is_current: false }).eq('class_id', ins.class_id)
    }
  }


  const { data: result, error } = await supabaseAdmin.from('semesters').insert(inserts).select()
  if (error) throw error
  return Array.isArray(data) ? result : result[0]
}

handlers.create_batch = async (supabaseAdmin, data) => {
  const payloads = Array.isArray(data) ? data : [data]
  const inserts = payloads.map(d => ({
    institute_id: d.institute_id, semester_id: d.semester_id, batch_name: d.batch_name, batch_type: d.batch_type
  }))

  const { data: result, error } = await supabaseAdmin.from('batches').insert(inserts).select()
  if (error) throw error
  return Array.isArray(data) ? result : result[0]
}

handlers.create_subject = async (supabaseAdmin, data) => {
  const payloads = Array.isArray(data) ? data : [data]
  const inserts = payloads.map(d => ({
    institute_id: d.institute_id,
    semester_id: d.semester_id,
    subject_name: d.subject_name,
    subject_code: d.subject_code,
    short_name: d.short_name || null,
    subject_type: d.subject_type,
    subject_category: d.subject_category || 'CORE',
    lecture_hours: d.lecture_hours !== undefined ? d.lecture_hours : 0,
    tutorial_hours: d.tutorial_hours !== undefined ? d.tutorial_hours : 0,
    practical_hours: d.practical_hours !== undefined ? d.practical_hours : 0,
    credits: d.credits !== undefined ? d.credits : null
  }))

  const { data: result, error } = await supabaseAdmin.from('subjects').insert(inserts).select()
  if (error) throw error
  return Array.isArray(data) ? result : result[0]
}

handlers.create_syllabus_unit = async (supabaseAdmin, data, caller) => {
  const payloads = Array.isArray(data) ? data : [data]
  const inserts = payloads.map(d => {
    let topicCount = parseInt(d.total_topics) || 0
    if (d.topics && Array.isArray(d.topics)) {
      topicCount = d.topics.length
    } else if (d.topics_text && typeof d.topics_text === 'string') {
      const lines = d.topics_text.split('\n').map((l: string) => l.trim()).filter(Boolean)
      if (lines.length > 0) topicCount = lines.length
    }
    if (topicCount > 10) topicCount = 10 // Strictly enforce max 10 topics per unit
    return {
      institute_id: d.institute_id,
      subject_id: d.subject_id,
      unit_no: d.unit_no,
      unit_name: d.unit_name,
      description: d.description || null,
      total_topics: topicCount
    }
  })

  const { data: result, error } = await supabaseAdmin.from('syllabus_units').insert(inserts).select()
  if (error) throw error

  // Insert topics if provided
  for (let i = 0; i < payloads.length; i++) {
    const p = payloads[i]
    const createdUnit = result[i]
    if (!createdUnit) continue

    let topicItems: any[] = []
    if (p.topics && Array.isArray(p.topics)) {
      topicItems = p.topics
    } else if (p.topics_text && typeof p.topics_text === 'string') {
      const lines = p.topics_text.split('\n').map((l: string) => l.trim()).filter(Boolean)
      topicItems = lines.map((l: string, idx: number) => {
        const match = l.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:-]?\s*(.*)$/)
        if (match) {
          return { topic_no: match[1], topic_title: match[2].trim() || match[1] }
        }
        return { topic_no: `${createdUnit.unit_no}.${idx + 1}`, topic_title: l }
      })
    }

    if (topicItems.length > 0) {
      // Deduplicate topics within unit to prevent duplicate topic numbers or titles
      const { data: exTopics } = await supabaseAdmin
        .from('syllabus_topics')
        .select('topic_no, topic_title')
        .eq('unit_id', createdUnit.id)
        .is('deleted_at', null)

      const seenNos = new Set((exTopics || []).map((t: any) => String(t.topic_no || '').trim().toLowerCase()))
      const seenTitles = new Set((exTopics || []).map((t: any) => String(t.topic_title || '').trim().toLowerCase()))

      const topicInserts = []
      for (const t of topicItems) {
        const noNorm = String(t.topic_no || '').trim().toLowerCase()
        const titleNorm = String(t.topic_title || '').trim().toLowerCase()
        if (!noNorm || !titleNorm) continue
        if (seenNos.has(noNorm) || seenTitles.has(titleNorm)) continue
        seenNos.add(noNorm)
        seenTitles.add(titleNorm)
        topicInserts.push({
          institute_id: createdUnit.institute_id,
          subject_id: createdUnit.subject_id,
          unit_id: createdUnit.id,
          topic_no: t.topic_no,
          topic_title: t.topic_title,
          created_by: caller?.profileId || null
        })
      }
      if (topicInserts.length > 0) {
        await supabaseAdmin.from('syllabus_topics').insert(topicInserts)
      }
    }
  }

  return Array.isArray(data) ? result : result[0]
}

handlers.create_syllabus_topic = async (supabaseAdmin, data, caller) => {
  const payloads = Array.isArray(data) ? data : [data]
  if (!payloads.length) return Array.isArray(data) ? [] : null

  // Ensure each payload has institute_id and subject_id from unit_id if missing
  const unitIds = [...new Set(payloads.map((d: any) => d.unit_id).filter(Boolean))]
  const unitMap: Record<string, any> = {}
  if (unitIds.length > 0) {
    const { data: units } = await supabaseAdmin
      .from('syllabus_units')
      .select('id, institute_id, subject_id, unit_no')
      .in('id', unitIds)
    if (units) {
      for (const u of units) {
        unitMap[u.id] = u
      }
    }
  }

  // Fetch existing topics for these units to prevent duplicates
  const { data: existingTopics } = await supabaseAdmin
    .from('syllabus_topics')
    .select('id, unit_id, topic_no, topic_title')
    .in('unit_id', unitIds)
    .is('deleted_at', null)

  const existingNoSet = new Set<string>()
  const existingTitleSet = new Set<string>()
  const unitTopicCount: Record<string, number> = {}
  if (existingTopics) {
    for (const et of existingTopics) {
      const uId = et.unit_id
      unitTopicCount[uId] = (unitTopicCount[uId] || 0) + 1
      const noNorm = String(et.topic_no || '').trim().toLowerCase()
      const titleNorm = String(et.topic_title || '').trim().toLowerCase()
      if (noNorm) existingNoSet.add(`${uId}::${noNorm}`)
      if (titleNorm) existingTitleSet.add(`${uId}::${titleNorm}`)
    }
  }

  const inserts: any[] = []
  for (const d of payloads) {
    const uInfo = unitMap[d.unit_id] || {}
    const instId = d.institute_id || uInfo.institute_id
    const subId = d.subject_id || uInfo.subject_id
    const tNo = String(d.topic_no || '').trim()
    const tTitle = String(d.topic_title || '').trim()

    if (!d.unit_id || !tNo || !tTitle) {
      continue
    }

    const noKey = `${d.unit_id}::${tNo.toLowerCase()}`
    const titleKey = `${d.unit_id}::${tTitle.toLowerCase()}`

    // Strictly enforce max 10 topics per unit limit
    if ((unitTopicCount[d.unit_id] || 0) >= 10) {
      continue
    }

    // Deduplicate against database and within the same batch
    if (existingNoSet.has(noKey) || existingTitleSet.has(titleKey)) {
      continue
    }

    unitTopicCount[d.unit_id] = (unitTopicCount[d.unit_id] || 0) + 1

    existingNoSet.add(noKey)
    existingTitleSet.add(titleKey)

    inserts.push({
      institute_id: instId,
      subject_id: subId,
      unit_id: d.unit_id,
      topic_no: tNo,
      topic_title: tTitle,
      is_completed: !!d.is_completed,
      created_by: caller?.profileId || null
    })
  }

  let result: any[] = []
  if (inserts.length > 0) {
    const { data: inserted, error } = await supabaseAdmin.from('syllabus_topics').insert(inserts).select()
    if (error) throw error
    result = inserted || []
  }

  // Update total_topics and stats for affected units
  for (const uId of unitIds) {
    const { data: allUnitTopics } = await supabaseAdmin
      .from('syllabus_topics')
      .select('id, is_completed')
      .eq('unit_id', uId)
      .is('deleted_at', null)

    const total = allUnitTopics ? allUnitTopics.length : 0
    const completed = allUnitTopics ? allUnitTopics.filter((t: any) => t.is_completed).length : 0
    const pct = total > 0 ? Number(((completed / total) * 100).toFixed(2)) : 0

    await supabaseAdmin.from('syllabus_units').update({
      total_topics: total,
      completed_topics: completed,
      current_percent: pct,
      updated_at: new Date().toISOString()
    }).eq('id', uId)
  }

  if (Array.isArray(data)) {
    return result.length > 0 ? result : (existingTopics || [])
  } else {
    return result[0] || (existingTopics && existingTopics.length > 0 ? existingTopics[0] : null)
  }
}

handlers.toggle_topic_completion = async (supabaseAdmin, data, caller) => {
  const { topic_id, is_completed, attendance_session_id } = data
  if (!topic_id) throw new Error('topic_id is required')

  const { data: topic, error: fetchErr } = await supabaseAdmin.from('syllabus_topics').select('id, unit_id, subject_id, institute_id').eq('id', topic_id).single()
  if (fetchErr || !topic) throw new Error('Topic not found')

  const updateData: any = {
    is_completed: !!is_completed,
    completed_at: is_completed ? new Date().toISOString() : null,
    completed_by: is_completed ? caller.profileId : null,
    attendance_session_id: is_completed ? (attendance_session_id || null) : null,
    updated_at: new Date().toISOString()
  }

  const { data: updatedTopic, error: upErr } = await supabaseAdmin.from('syllabus_topics').update(updateData).eq('id', topic_id).select().single()
  if (upErr) throw upErr

  const { data: allTopics } = await supabaseAdmin.from('syllabus_topics').select('id, is_completed').eq('unit_id', topic.unit_id).is('deleted_at', null)
  if (allTopics && allTopics.length > 0) {
    const total = allTopics.length
    const completed = allTopics.filter((t: any) => t.is_completed).length
    const percent = Number(((completed / total) * 100).toFixed(2))
    await supabaseAdmin.from('syllabus_units').update({
      total_topics: total,
      completed_topics: completed,
      current_percent: percent,
      updated_at: new Date().toISOString()
    }).eq('id', topic.unit_id)
  }

  return updatedTopic
}

handlers.save_syllabus_unit_progress = async (supabaseAdmin, data, caller) => {
  const { unit_id, teacher_assignment_id, attendance_session_id, topics_covered, progress_date, topics, note } = data
  if (!unit_id) throw new Error('unit_id is required')

  const { data: unit, error: uFetchErr } = await supabaseAdmin
    .from('syllabus_units')
    .select('id, institute_id, subject_id, unit_no, unit_name, current_percent')
    .eq('id', unit_id)
    .single()
  if (uFetchErr || !unit) throw new Error('Unit not found')

  const instId = unit.institute_id
  const subId = unit.subject_id

  // 1. Process each topic in topics array
  if (Array.isArray(topics) && topics.length > 0) {
    for (const t of topics) {
      const isDone = !!t.is_completed
      const completedAt = isDone ? (t.completed_at || new Date().toISOString()) : null
      const completedBy = isDone ? caller.profileId : null

      if (t.id && !String(t.id).startsWith('draft_')) {
        await supabaseAdmin.from('syllabus_topics').update({
          is_completed: isDone,
          completed_at: completedAt,
          completed_by: completedBy,
          updated_at: new Date().toISOString()
        }).eq('id', t.id)
      } else {
        await supabaseAdmin.from('syllabus_topics').insert([{
          institute_id: instId,
          subject_id: subId,
          unit_id: unit_id,
          topic_no: String(t.topic_no || '').trim(),
          topic_title: String(t.topic_title || '').trim(),
          is_completed: isDone,
          completed_at: completedAt,
          completed_by: completedBy
        }])
      }
    }
  }

  // 2. Fetch all current topics for this unit
  const { data: allTopics } = await supabaseAdmin
    .from('syllabus_topics')
    .select('id, topic_no, topic_title, is_completed, completed_at')
    .eq('unit_id', unit_id)
    .is('deleted_at', null)
    .order('topic_no', { ascending: true })

  const total = allTopics ? allTopics.length : 0
  const completed = allTopics ? allTopics.filter((t: any) => t.is_completed).length : 0
  const percent = total > 0 ? Number(((completed / total) * 100).toFixed(2)) : 0
  const prevPct = Number(unit.current_percent) || 0

  // 3. Update syllabus_units
  await supabaseAdmin.from('syllabus_units').update({
    total_topics: total,
    completed_topics: completed,
    current_percent: percent,
    updated_at: new Date().toISOString()
  }).eq('id', unit_id)

  // 4. Record syllabus_progress history log (smart merge if same date & lecture)
  const pDate = progress_date || (new Date()).toISOString().split('T')[0]
  const finalNote = (note && String(note).trim()) ? String(note).trim() : null
  
  if (teacher_assignment_id) {
    let checkQ = supabaseAdmin
      .from('syllabus_progress')
      .select('id, topics_covered, previous_percent, total_percent, added_percent, note')
      .eq('teacher_assignment_id', teacher_assignment_id)
      .eq('unit_id', unit_id)
      .eq('progress_date', pDate)
      .is('deleted_at', null)

    if (attendance_session_id) {
      checkQ = checkQ.eq('attendance_session_id', attendance_session_id)
    }

    const { data: existingRows } = await checkQ.order('created_at', { ascending: false }).limit(1)
    const exRow = existingRows && existingRows.length > 0 ? existingRows[0] : null

    if (exRow) {
      // Merge topics without duplicates
      let exTopics = Array.isArray(exRow.topics_covered) ? exRow.topics_covered : []
      const tMap = new Map()
      exTopics.forEach((t: any) => {
        const k = String(t.no || t.topic_no || t.title || '').trim().toLowerCase()
        if (k) tMap.set(k, { no: String(t.no || t.topic_no || '').trim(), title: String(t.title || t.topic_title || '').trim() })
      })
      const newTopics = Array.isArray(topics_covered) ? topics_covered : []
      newTopics.forEach((t: any) => {
        const k = String(t.no || t.topic_no || t.title || '').trim().toLowerCase()
        if (k) tMap.set(k, { no: String(t.no || t.topic_no || '').trim(), title: String(t.title || t.topic_title || '').trim() })
      })
      const mergedTopics = Array.from(tMap.values())
      const basePrev = Number(exRow.previous_percent) || 0
      const combinedAdded = Math.max(0, Number((percent - basePrev).toFixed(2)))
      let updatedNote = exRow.note || null
      if (finalNote) {
        updatedNote = updatedNote && !updatedNote.includes(finalNote) ? `${updatedNote} | ${finalNote}` : finalNote
      }

      await supabaseAdmin.from('syllabus_progress').update({
        topics_covered: mergedTopics,
        total_percent: percent,
        added_percent: combinedAdded,
        note: updatedNote
      }).eq('id', exRow.id)
    } else {
      await supabaseAdmin.from('syllabus_progress').insert([{
        unit_id: unit_id,
        teacher_assignment_id: teacher_assignment_id,
        attendance_session_id: attendance_session_id || null,
        topics_covered: Array.isArray(topics_covered) ? topics_covered : [],
        progress_date: pDate,
        previous_percent: prevPct,
        added_percent: Math.max(0, Number((percent - prevPct).toFixed(2))),
        total_percent: percent,
        note: finalNote
      }])
    }
  }

  return {
    unit_id,
    total_topics: total,
    completed_topics: completed,
    current_percent: percent,
    topics: allTopics || []
  }
}

// ========================================================================
// USER MANAGEMENT HANDLERS
// ========================================================================
handlers.create_user = async (supabaseAdmin, data, caller) => {
  let { email, password, full_name, role, institute_id, academic_year_id, department_id, phone, gender, dob, register_no, admission_no, student_profile_id, relationship, parent_phone } = data

  if (role === 'PARENT') {
    if (!phone) throw new Error('Phone number is strictly required for Parent accounts to serve as the default password.')
    if (!student_profile_id) throw new Error('Parent accounts must be linked to a student_profile_id during creation.')
    password = phone // Force password to be phone number
  }

  phone = phone ? String(phone).trim() : null
  email = email ? String(email).trim() : null

  if (!phone && !email) throw new Error('Either Mobile Number or Email is required for account creation.')
  if (!password) throw new Error('Password is required.')
  if (email && !isValidEmail(email)) throw new Error('Invalid email format.')

  if (caller.role !== 'SUPERADMIN') {
    if (!institute_id) throw new Error('Institute ID is required.')
    if (!caller.instituteIds.includes(institute_id)) {
      throw new Error('Forbidden: You can only create users in your own institute.')
    }
  }
  if ((caller.role === 'ADMIN' || caller.role === 'HOD') && department_id) {
    if (!caller.departmentIds.includes(department_id)) {
      throw new Error('Forbidden: Department not in your scope.')
    }
  }

  // Zero-Twilio Auth payload:
  // If email is provided, use it. If only phone is provided, use cleanDigits + '@gmail.com' for seamless ₹0 mobile login.
  const rawPhoneDigits = phone ? phone.replace(/[\s-+]/g, '').slice(-10) : null;
  const authEmail = email ? email : (rawPhoneDigits ? `${rawPhoneDigits}@gmail.com` : null);

  if (!authEmail) throw new Error('Could not determine authentication login identifier.');

  const authPayload: any = {
    email: authEmail,
    password,
    email_confirm: true,
    user_metadata: { full_name, phone: rawPhoneDigits || phone }
  };

  const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser(authPayload)
  if (createError) throw createError

  const { data: profile, error: pError } = await supabaseAdmin.from('profiles').insert([{
    auth_user_id: newUser.user.id, full_name, email: email || authEmail, phone: phone || rawPhoneDigits || null, gender: gender || null, dob: dob || null, register_no: register_no || null, parent_phone: parent_phone || null
  }]).select()
  if (pError || !profile || profile.length === 0) {
    await supabaseAdmin.auth.admin.deleteUser(newUser.user.id)
    throw new Error('Failed to create profile: ' + (pError?.message || 'Profile insert returned empty result'))
  }

  if (role && role !== 'SUPERADMIN' && role !== 'PARENT' && role !== 'STUDENT') {
    const { data: staffData, error: staffErr } = await supabaseAdmin.from('staff_admissions').insert([{
      profile_id: profile[0].id,
      institute_id,
      academic_year_id,
      role,
      admission_no: admission_no || `STF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      employee_code: register_no || admission_no || null,
      register_no: register_no || null,
      snapshot_name: full_name || email || phone,
      snapshot_email: email || phone,
      status: 'ACTIVE'
    }]).select()
    if (staffErr) throw new Error('Failed to create staff admission: ' + staffErr.message)

    if (department_id) {
      const { error: deptErr } = await supabaseAdmin.from('department_assignments').insert([{
        staff_admission_id: staffData[0].id,
        institute_id,
        academic_year_id,
        department_id
      }])
      if (deptErr) throw new Error('Failed to assign department: ' + deptErr.message)
    }
  } else if (role === 'STUDENT') {
    const finalAdm = String(admission_no || register_no || data.admissionNo || '').trim()
    if (!finalAdm) throw new Error('Missing admission_no (strictly compulsory for student admission)')
    const finalReg = String(register_no || finalAdm).trim()
    const { error: stuErr } = await supabaseAdmin.from('student_admissions').insert([{
      profile_id: profile[0].id,
      institute_id,
      academic_year_id,
      admission_no: finalAdm,
      register_no: finalReg,
      snapshot_name: full_name || email || phone,
      snapshot_email: email || phone,
      parent_phone: parent_phone || null,
      status: 'ACTIVE'
    }])
    if (stuErr) throw new Error('Failed to create student admission: ' + stuErr.message)
  } else if (role === 'SUPERADMIN') {
    const { error: saErr } = await supabaseAdmin.from('system_roles').insert([{ profile_id: profile[0].id, role: 'SUPERADMIN' }])
    if (saErr) throw new Error('Failed to assign superadmin role: ' + saErr.message)
  } else if (role === 'PARENT') {
    const { error: parentErr } = await supabaseAdmin.from('parent_student_links').insert([{
      parent_profile_id: profile[0].id,
      student_profile_id: student_profile_id,
      relationship: relationship || 'Parent'
    }])
    if (parentErr) throw new Error('Failed to link parent to student: ' + parentErr.message)
  }

  return { user_id: newUser.user.id, profile_id: profile[0].id }
}

handlers.admin_update_profile_and_password = async (supabaseAdmin, data, caller) => {
  if (caller.rank > RANK_MAP['HOD']) {
    throw new Error(`Forbidden: Insufficient privileges (Role: ${caller.role}, Rank: ${caller.rank})`)
  }

  const { action, p_profile_id, p_academic_year_id, p_institute_id, p_new_password, ...profileUpdates } = data

  // Clean the payload: remove nulls or undefined values from profileUpdates
  const cleanedUpdates: any = {}
  for (const [k, v] of Object.entries(profileUpdates)) {
    // We only update if it is not exactly null or undefined.
    // If the user wants to clear it, they can send an empty string.
    if (v !== null && v !== undefined) {
      // Map p_ prefix to actual column names
      const colName = k.startsWith('p_') ? k.substring(2) : k;
      cleanedUpdates[colName] = v;
    }
  }


  // Update profile
  if (Object.keys(cleanedUpdates).length > 0) {
    const { error: pErr } = await supabaseAdmin.from('profiles').update(cleanedUpdates).eq('id', p_profile_id)
    if (pErr) throw pErr
  }

  // Fetch the user's auth_user_id for auth updates
  const { data: profile } = await supabaseAdmin.from('profiles').select('auth_user_id').eq('id', p_profile_id).single()

  // Update password if provided
  if (p_new_password && profile && profile.auth_user_id) {
    await supabaseAdmin.auth.admin.updateUserById(profile.auth_user_id, { password: p_new_password })
  }

  // Update Auth Email if email was changed
  if (cleanedUpdates.email && profile && profile.auth_user_id) {
    await supabaseAdmin.auth.admin.updateUserById(profile.auth_user_id, { email: cleanedUpdates.email, email_confirm: true })
  }

  // Update Auth Phone if phone was changed
  if (cleanedUpdates.phone && profile && profile.auth_user_id) {
    const rawDigits = String(cleanedUpdates.phone).replace(/[\s-]/g, '')
    const formattedPhone = rawDigits.startsWith('+') ? rawDigits : ('+91' + rawDigits)
    await supabaseAdmin.auth.admin.updateUserById(profile.auth_user_id, { phone: formattedPhone, phone_confirm: true })
  }

  // Update Academic Year Specific Snapshots in Admissions
  if ((cleanedUpdates.email || cleanedUpdates.full_name || cleanedUpdates.parent_phone) && p_academic_year_id) {
    const snapshotUpdate: any = {}
    if (cleanedUpdates.email) snapshotUpdate.snapshot_email = cleanedUpdates.email
    if (cleanedUpdates.full_name) snapshotUpdate.snapshot_name = cleanedUpdates.full_name

    let queryStaff = supabaseAdmin.from('staff_admissions').update(snapshotUpdate).eq('profile_id', p_profile_id).eq('academic_year_id', p_academic_year_id)

    // For students, also update parent_phone if parent_phone was changed
    if (cleanedUpdates.parent_phone) snapshotUpdate.parent_phone = cleanedUpdates.parent_phone
    let queryStudent = supabaseAdmin.from('student_admissions').update(snapshotUpdate).eq('profile_id', p_profile_id).eq('academic_year_id', p_academic_year_id)

    if (p_institute_id) {
      queryStaff = queryStaff.eq('institute_id', p_institute_id)
      queryStudent = queryStudent.eq('institute_id', p_institute_id)
    }

    await Promise.all([queryStaff, queryStudent])
  }

  return { success: true, message: 'Profile updated' }
}

handlers.update_user = async (supabaseAdmin, data) => {
  const { email, full_name, phone, ...rest } = data
  const { data: profile, error } = await supabaseAdmin.from('profiles')
    .update({ full_name, phone, ...rest })
    .eq('email', email)
    .select('id')
    .maybeSingle()
  if (error || !profile) throw new Error('User not found')
  return { message: 'User updated' }
}

handlers.delete_user = async (supabaseAdmin, data, caller) => {
  const { email } = data
  const { data: profile, error } = await supabaseAdmin.from('profiles')
    .update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId })
    .eq('email', email)
    .select('id')
    .maybeSingle()
  if (error || !profile) throw new Error('User not found')
  return { message: 'User soft-deleted' }
}

handlers.restore_user = async (supabaseAdmin, data) => {
  const { email } = data
  const { data: profile, error } = await supabaseAdmin.from('profiles')
    .update({ deleted_at: null, deleted_by: null })
    .eq('email', email)
    .select('id')
    .maybeSingle()
  if (error || !profile) throw new Error('User not found')
  return { message: 'User restored' }
}

handlers.reset_password = async (supabaseAdmin, data) => {
  const { email, new_password } = data
  const { data: profile } = await supabaseAdmin.from('profiles').select('auth_user_id').eq('email', email).single()
  if (!profile || !profile.auth_user_id) throw new Error('Auth user not found')
  await supabaseAdmin.auth.admin.updateUserById(profile.auth_user_id, { password: new_password })
  return { message: 'Password reset' }
}

handlers.change_email = async (supabaseAdmin, data) => {
  const { email, new_email } = data
  if (!isValidEmail(new_email)) throw new Error('Invalid new email format')
  const { data: profile, error } = await supabaseAdmin.from('profiles')
    .update({ email: new_email })
    .eq('email', email)
    .select('auth_user_id')
    .maybeSingle()
  if (error || !profile || !profile.auth_user_id) throw new Error('User not found')
  await supabaseAdmin.auth.admin.updateUserById(profile.auth_user_id, { email: new_email })
  return { message: 'Email updated' }
}

// ========================================================================
// ROLE & DEPARTMENT ASSIGNMENT HANDLERS
// ========================================================================
handlers.assign_role = async (supabaseAdmin, data, caller) => {
  const { email, role, institute_id, academic_year_id, hod_departments } = data
  const { data: prof } = await supabaseAdmin.from('profiles').select('id, full_name').eq('email', email).single()
  if (!prof) throw new Error('User not found')

  let staffId
  const { data: existing } = await supabaseAdmin.from('staff_admissions').select('id').eq('profile_id', prof.id).eq('institute_id', institute_id).eq('academic_year_id', academic_year_id).is('deleted_at', null).maybeSingle()
  if (existing) {
    staffId = existing.id
    await supabaseAdmin.from('staff_admissions').update({ role }).eq('id', staffId)
  } else {
    const { data: newStaff } = await supabaseAdmin.from('staff_admissions').insert([{
      profile_id: prof.id, institute_id, academic_year_id, role,
      admission_no: `STF-${Date.now()}`, snapshot_name: prof.full_name || email, snapshot_email: email, status: 'ACTIVE'
    }]).select().single()
    staffId = newStaff.id
  }
  // Handle HOD department assignments
  if (role === 'HOD' || role === 'ADMIN') {
    if (hod_departments !== undefined) {
      // Soft-delete existing assignments
      await supabaseAdmin.from('department_assignments').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('staff_admission_id', staffId).is('deleted_at', null)
      // Insert new assignments if any
      if (hod_departments.length > 0) {
        const inserts = hod_departments.map((deptId: string) => ({ staff_admission_id: staffId, institute_id, academic_year_id, department_id: deptId, created_by: caller.profileId, updated_by: caller.profileId }))
        await supabaseAdmin.from('department_assignments').insert(inserts)
      }
    }
  }
  return { message: 'Role assigned', staff_admission_id: staffId }
}

handlers.assign_department = async (supabaseAdmin, data, caller) => {
  const { staff_admission_id, department_ids, institute_id, academic_year_id } = data
  if (!institute_id || !academic_year_id) throw new Error('institute_id and academic_year_id are required')

  await supabaseAdmin.from('department_assignments').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('staff_admission_id', staff_admission_id).is('deleted_at', null)

  const inserts = department_ids.map((deptId: string) => ({
    staff_admission_id,
    department_id: deptId,
    institute_id,
    academic_year_id,
    created_by: caller.profileId,
    updated_by: caller.profileId
  }))

  if (inserts.length > 0) {
    const { error: insErr } = await supabaseAdmin.from('department_assignments').insert(inserts)
    if (insErr) throw new Error('Failed to insert department assignments: ' + insErr.message)
  }
  return { message: 'Departments assigned' }
}

handlers.assign_principal = async (supabaseAdmin, data) => {
  const { email, institute_id, academic_year_id } = data
  const { data: prof } = await supabaseAdmin.from('profiles').select('id, full_name').eq('email', email).single()
  if (!prof) throw new Error('User not found')
  const { data: existing } = await supabaseAdmin.from('staff_admissions').select('id').eq('profile_id', prof.id).eq('institute_id', institute_id).eq('academic_year_id', academic_year_id).is('deleted_at', null).maybeSingle()
  if (existing) {
    await supabaseAdmin.from('staff_admissions').update({ role: 'PRINCIPAL' }).eq('id', existing.id)
  } else {
    await supabaseAdmin.from('staff_admissions').insert([{
      profile_id: prof.id, institute_id, academic_year_id, role: 'PRINCIPAL',
      admission_no: `PRN-${Date.now()}`, snapshot_name: prof.full_name || email, snapshot_email: email, status: 'ACTIVE'
    }])
  }
  return { message: 'Principal assigned' }
}

// ========================================================================
// TEACHER ASSIGNMENT & ENROLMENT
// ========================================================================
handlers.assign_teacher = async (supabaseAdmin, data, caller) => {
  const { teacher_email, teacher_profile_id, institute_id, academic_year_id, assignments } = data
  if ((!teacher_email && !teacher_profile_id) || !assignments || !Array.isArray(assignments)) {
    throw new Error('Invalid teacher assignment payload')
  }

  let prof: any = null
  if (teacher_profile_id) {
    const { data: p } = await supabaseAdmin.from('profiles').select('id, full_name, email, phone').eq('id', teacher_profile_id).maybeSingle()
    prof = p
  } else if (teacher_email) {
    const { data: p } = await supabaseAdmin.from('profiles').select('id, full_name, email, phone').eq('email', teacher_email).maybeSingle()
    prof = p
  }

  if (!prof) throw new Error('Teacher not found')

  const effectiveEmail = prof.email || (prof.phone ? `${prof.phone}@gmail.com` : teacher_email || 'teacher@institute.edu')

  let staffAdmissionId
  const { data: existingStaff } = await supabaseAdmin.from('staff_admissions').select('id').eq('profile_id', prof.id).eq('institute_id', institute_id).eq('academic_year_id', academic_year_id).is('deleted_at', null).maybeSingle()
  if (existingStaff) {
    staffAdmissionId = existingStaff.id
    await supabaseAdmin.from('staff_admissions').update({ role: 'TEACHER' }).eq('id', staffAdmissionId)
  } else {
    const { data: newStaff } = await supabaseAdmin.from('staff_admissions').insert({
      profile_id: prof.id, institute_id, academic_year_id, role: 'TEACHER',
      admission_no: `TCH-${Date.now()}`, snapshot_name: prof.full_name || effectiveEmail, snapshot_email: effectiveEmail, status: 'ACTIVE'
    }).select('id').single()
    staffAdmissionId = newStaff.id
  }

  const inserts = assignments.map((a: any) => ({
    profile_id: prof.id,
    staff_admission_id: staffAdmissionId,
    institute_id,
    academic_year_id,
    department_id: a.department_id,
    class_id: a.class_id,
    semester_id: a.semester_id,
    subject_id: a.subject_id,
    batch_id: a.batch_id,
    status: 'ACTIVE'
  }))

  const { error } = await supabaseAdmin.from('teacher_assignments').insert(inserts)
  if (error) throw error
  return { message: `${inserts.length} assignment(s) created` }
}

handlers.enrol_student = async (supabaseAdmin, data) => {
  const { student_admission_id, institute_id, academic_year_id, department_id, class_id, semester_id, enrolment_type, roll_no, pnr_no, batch_ids, subject_ids } = data
  const { data: existing } = await supabaseAdmin.from('student_enrolments').select('id, semester_id').eq('student_admission_id', student_admission_id).eq('status', 'ACTIVE').is('deleted_at', null).maybeSingle();
  if (existing) {
    if (existing.semester_id === semester_id) throw new Error('Student is already enrolled in this semester.');
    await supabaseAdmin.from('student_enrolments').update({ status: 'DROPPED', deleted_at: new Date().toISOString() }).eq('id', existing.id);
  }

  const cleanRollNo = roll_no != null ? String(roll_no).trim() : ''
  if (!cleanRollNo) throw new Error('Roll number (roll_no) is compulsory.')

  const { data: enrolment, error } = await supabaseAdmin.from('student_enrolments').insert([{
    student_admission_id, institute_id, academic_year_id, enrolment_type: enrolment_type || 'REGULAR',
    department_id, class_id, semester_id, roll_no: cleanRollNo, pnr_no: pnr_no || null, status: 'ACTIVE'
  }]).select().single()
  if (error) throw error

  if (batch_ids && batch_ids.length > 0) {
    const batchInserts = batch_ids.map((bid: string) => ({ student_enrolment_id: enrolment.id, batch_id: bid }))
    await supabaseAdmin.from('student_batches').insert(batchInserts)
  }
  if (subject_ids && subject_ids.length > 0) {
    const subjectInserts = subject_ids.map((sid: string) => ({ student_enrolment_id: enrolment.id, subject_id: sid }))
    await supabaseAdmin.from('student_subjects').insert(subjectInserts)
  }
  return enrolment
}

handlers.reassign_roll_numbers = async (supabaseAdmin, data) => {
  const { semester_id, enrolment_ids, order_by = 'gap_close', starting_roll_no = 1, assignments } = data

  // If explicit assignments are passed (from interactive preview), apply them directly
  if (assignments && Array.isArray(assignments) && assignments.length > 0) {
    // Step 1: Assign temporary values to avoid clash
    await Promise.all(assignments.map((item: any, idx: number) =>
      supabaseAdmin.from('student_enrolments').update({ roll_no: `TMP-${Date.now()}-${idx}` }).eq('id', item.enrolment_id)
    ))
    // Step 2: Assign final roll numbers
    await Promise.all(assignments.map((item: any) =>
      supabaseAdmin.from('student_enrolments').update({ roll_no: String(item.roll_no).trim() }).eq('id', item.enrolment_id)
    ))
    return { success: true, message: `Successfully reassigned ${assignments.length} roll numbers.` }
  }

  if (!semester_id) throw new Error("Missing semester_id")

  let query = supabaseAdmin
    .from('student_enrolments')
    .select('id, roll_no, student_admissions!inner(admission_no, profiles!student_admissions_profile_id_fkey!inner(full_name))')
    .eq('semester_id', semester_id)
    .eq('status', 'ACTIVE')
    .is('deleted_at', null)

  if (enrolment_ids && Array.isArray(enrolment_ids) && enrolment_ids.length > 0) {
    query = query.in('id', enrolment_ids)
  }

  const { data: enrolments, error: fetchErr } = await query
  if (fetchErr) throw fetchErr
  if (!enrolments || enrolments.length === 0) return { success: true, message: "No active students to reassign." }

  const startNum = parseInt(String(starting_roll_no), 10) || 1

  enrolments.sort((a: any, b: any) => {
    if (order_by === 'name_asc') {
      const nameA = a.student_admissions?.profiles?.full_name || ''
      const nameB = b.student_admissions?.profiles?.full_name || ''
      return nameA.localeCompare(nameB)
    } else if (order_by === 'adm_no') {
      const admA = a.student_admissions?.admission_no || ''
      const admB = b.student_admissions?.admission_no || ''
      return admA.localeCompare(admB)
    } else {
      // gap_close (preserve existing numeric sequence and eliminate gaps)
      const rA = parseInt(a.roll_no)
      const rB = parseInt(b.roll_no)
      if (!isNaN(rA) && !isNaN(rB)) {
        if (rA !== rB) return rA - rB
      }
      const nameA = a.student_admissions?.profiles?.full_name || ''
      const nameB = b.student_admissions?.profiles?.full_name || ''
      return nameA.localeCompare(nameB)
    }
  })

  // Step 1: Assign temporary values to avoid clash
  await Promise.all(enrolments.map((enrol: any, idx: number) => 
    supabaseAdmin.from('student_enrolments').update({ roll_no: `TMP-${Date.now()}-${idx}` }).eq('id', enrol.id)
  ))

  // Step 2: Assign final sequential roll numbers
  await Promise.all(enrolments.map((enrol: any, idx: number) => 
    supabaseAdmin.from('student_enrolments').update({ roll_no: (startNum + idx).toString() }).eq('id', enrol.id)
  ))

  return { success: true, message: `Successfully reassigned ${enrolments.length} roll numbers.` }
}

handlers.promote_students = async (supabaseAdmin, data) => {
  const { institute_id, target_academic_year_id, target_department_id, target_class_id, target_semester_id, student_enrolment_ids, target_batch_ids, target_subject_ids, starting_roll_no } = data;
  
  if (!student_enrolment_ids || student_enrolment_ids.length === 0) throw new Error("No students selected for promotion.");
  
  // 1. Fetch the old enrolments to get student_admission_id
  const { data: oldEnrols, error: fetchErr } = await supabaseAdmin
    .from('student_enrolments')
    .select('id, student_admission_id, enrolment_type')
    .in('id', student_enrolment_ids);
    
  if (fetchErr) throw fetchErr;

  let currentRoll = 0;
  if (starting_roll_no) {
      const parsed = parseInt(starting_roll_no, 10);
      if (!isNaN(parsed)) currentRoll = parsed - 1;
  } else {
      // Find max numeric roll number in target semester
      const { data: existingEnrols } = await supabaseAdmin.from('student_enrolments').select('roll_no').eq('semester_id', target_semester_id);
      let maxRoll = 0;
      existingEnrols?.forEach(e => {
          if (e.roll_no) {
              const num = parseInt(e.roll_no, 10);
              if (!isNaN(num) && num > maxRoll) maxRoll = num;
          }
      });
      currentRoll = maxRoll;
  }
  
  // 2. Mark old ones as COMPLETED
  await supabaseAdmin.from('student_enrolments').update({ status: 'COMPLETED' }).in('id', student_enrolment_ids);
  
  // 3. Create new enrolments
  const newInserts = oldEnrols.map((enrol, idx) => ({
    student_admission_id: enrol.student_admission_id,
    institute_id,
    academic_year_id: target_academic_year_id,
    department_id: target_department_id,
    class_id: target_class_id,
    semester_id: target_semester_id,
    enrolment_type: enrol.enrolment_type || 'REGULAR',
    roll_no: (currentRoll + idx + 1).toString(),
    status: 'ACTIVE'
  }))
  
  const { data: newEnrols, error: insertErr } = await supabaseAdmin.from('student_enrolments').insert(newInserts).select();
  if (insertErr) {
    // Attempt rollback (rudimentary)
    await supabaseAdmin.from('student_enrolments').update({ status: 'ACTIVE' }).in('id', student_enrolment_ids);
    throw new Error('Failed to create new enrolments: ' + insertErr.message);
  }

  // 4. Assign Batches and Subjects if provided
  if ((target_batch_ids && target_batch_ids.length > 0) || (target_subject_ids && target_subject_ids.length > 0)) {
      const batchInserts = [];
      const subjectInserts = [];

      for (const enrol of newEnrols) {
          if (target_batch_ids && target_batch_ids.length > 0) {
              target_batch_ids.forEach((batchId: string) => {
                  batchInserts.push({ student_enrolment_id: enrol.id, batch_id: batchId });
              });
          }
          if (target_subject_ids && target_subject_ids.length > 0) {
              target_subject_ids.forEach((subId: string) => {
                  subjectInserts.push({ student_enrolment_id: enrol.id, subject_id: subId });
              });
          }
      }

      if (batchInserts.length > 0) {
          await supabaseAdmin.from('student_batches').insert(batchInserts);
      }
      if (subjectInserts.length > 0) {
          await supabaseAdmin.from('student_subjects').insert(subjectInserts);
      }
  }
  
  return { success: true, promoted_count: newEnrols.length };
}

// ========================================================================
// ATTENDANCE HANDLERS
// ========================================================================
handlers.mark_attendance = async (supabaseAdmin, data, caller) => {
  const { teacher_assignment_id, attendance_date, start_time, end_time, topic, note, records } = data
  if (!records || records.length === 0) throw new Error('Cannot mark attendance without student records.')

  const { data: assignment } = await supabaseAdmin.from('teacher_assignments').select('profile_id').eq('id', teacher_assignment_id).is('deleted_at', null).single()
  if (!assignment) throw new Error('Invalid teacher assignment.')
  if (assignment.profile_id !== caller.profileId) {
    throw new Error('Forbidden: You are not the assigned teacher for this assignment.')
  }

  const { data: session, error: sessionError } = await supabaseAdmin.from('attendance_sessions').insert([{
    teacher_assignment_id, attendance_date, start_time, end_time, topic, note, status: 'COMPLETED'
  }]).select('id').single()
  if (sessionError) throw new Error('Failed to create attendance session: ' + sessionError.message)

  const attendanceInserts = records.map((r: any) => ({
    attendance_session_id: session.id,
    student_batch_id: r.student_batch_id,
    student_enrolment_id: r.student_enrolment_id,
    roll_no: r.roll_no,
    status: r.status,
    remark: r.remark || null
  }))

  const { error: recordError } = await supabaseAdmin.from('attendance_records').insert(attendanceInserts)
  if (recordError) {
    await supabaseAdmin.from('attendance_sessions').update({ deleted_at: new Date().toISOString() }).eq('id', session.id)
    throw new Error('Failed to insert attendance records: ' + recordError.message)
  }

  return { message: 'Attendance marked successfully.', session_id: session.id, records_processed: records.length }
}

handlers.mark_attendance_batch = async (supabaseAdmin, data, caller) => {
  const { teacher_assignment_id, attendance_date, start_time, end_time, topic, note, records } = data
  if (!records || records.length === 0) throw new Error('Cannot mark attendance without student records.')
  if (records.length > 200) throw new Error('Maximum 200 records per batch.')

  const { data: assignment } = await supabaseAdmin.from('teacher_assignments').select('profile_id, id').eq('id', teacher_assignment_id).is('deleted_at', null).single()
  if (!assignment) throw new Error('Invalid teacher assignment.')
  if (assignment.profile_id !== caller.profileId) {
    throw new Error('Forbidden: You are not the assigned teacher for this assignment.')
  }

  const { data: session, error: sessionError } = await supabaseAdmin.from('attendance_sessions').insert([{
    teacher_assignment_id, attendance_date, start_time, end_time, topic, note, status: 'COMPLETED'
  }]).select('id').single()
  if (sessionError) throw new Error('Failed to create session: ' + sessionError.message)

  const attendanceInserts = records.map((r: any) => ({
    attendance_session_id: session.id,
    student_batch_id: r.student_batch_id,
    student_enrolment_id: r.student_enrolment_id,
    roll_no: r.roll_no,
    status: r.status,
    remark: r.remark || null
  }))

  const { error: recordError } = await supabaseAdmin.from('attendance_records').insert(attendanceInserts)
  if (recordError) {
    await supabaseAdmin.from('attendance_sessions').delete().eq('id', session.id)
    throw new Error('Failed to insert records: ' + recordError.message)
  }

  const { data: summary } = await supabaseAdmin
    .from('student_overall_summaries')
    .select('student_enrolment_id, total_lectures_held, total_lectures_attended')
    .in('student_enrolment_id', records.map((r: any) => r.student_enrolment_id))

  return {
    message: 'Batch attendance marked and synced.',
    session_id: session.id,
    records_processed: records.length,
    summaries: summary || []
  }
}

handlers.update_attendance = async (supabaseAdmin, data, caller) => {
  const { attendance_session_id, teacher_assignment_id, attendance_date, start_time, end_time, topic, note, records } = data
  if (!attendance_session_id) throw new Error('Missing attendance_session_id')

  const { data: assignment } = await supabaseAdmin.from('teacher_assignments').select('profile_id').eq('id', teacher_assignment_id).is('deleted_at', null).single()
  if (!assignment) throw new Error('Invalid teacher assignment.')
  if (assignment.profile_id !== caller.profileId) {
    throw new Error('Forbidden: You are not the assigned teacher for this assignment.')
  }

  const { error: sessionUpdateError } = await supabaseAdmin.from('attendance_sessions').update({
    attendance_date, start_time, end_time, topic, note
  }).eq('id', attendance_session_id).eq('teacher_assignment_id', teacher_assignment_id)
  if (sessionUpdateError) throw new Error('Failed to update session: ' + sessionUpdateError.message)

  const attendanceUpserts = records.map((r: any) => {
    const payload: any = {
      attendance_session_id: attendance_session_id,
      student_batch_id: r.student_batch_id,
      student_enrolment_id: r.student_enrolment_id,
      roll_no: r.roll_no,
      status: r.status,
      remark: r.remark || null
    }
    if (r.id) payload.id = r.id
    return payload
  })
  const { error: recordError } = await supabaseAdmin.from('attendance_records').upsert(attendanceUpserts)
  if (recordError) throw new Error('Failed to update attendance records: ' + recordError.message)

  await supabaseAdmin.rpc('batch_sync_attendance', { p_session_id: attendance_session_id })

  return { message: 'Attendance updated and synced.', session_id: attendance_session_id, records_processed: records.length }
}

handlers.delete_attendance_session = async (supabaseAdmin, data, caller) => {
  const { attendance_session_id } = data
  const { data: session } = await supabaseAdmin.from('attendance_sessions').select('teacher_assignment_id').eq('id', attendance_session_id).single()
  if (!session) throw new Error('Session not found')
  const { data: assignment } = await supabaseAdmin.from('teacher_assignments').select('profile_id').eq('id', session.teacher_assignment_id).single()
  if (!assignment) throw new Error('Assignment not found')
  if (assignment.profile_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You are not the assigned teacher for this session.')
  }

  await supabaseAdmin.from('attendance_sessions').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('id', attendance_session_id)
  await supabaseAdmin.from('attendance_records').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('attendance_session_id', attendance_session_id)
  return { message: 'Session and records deleted successfully.' }
}

// ========================================================================
// REPORT HANDLERS (no frontend calculation — all done in PostgreSQL)
// ========================================================================

handlers.get_institute_stats = async (supabaseAdmin, data) => {
  const { institute_id } = data
  if (!institute_id) throw new Error('institute_id required')
  // We use service_role, so we can select from materialized views directly
  const { data: result, error } = await supabaseAdmin.from('mv_institute_stats').select('*').eq('institute_id', institute_id)
  if (error) throw error
  return result
}

handlers.get_daily_attendance = async (supabaseAdmin, data) => {
  const { institute_id, start_date, end_date, department_id } = data
  if (!institute_id) throw new Error('institute_id required')
  let query = supabaseAdmin.from('mv_daily_attendance').select('*').eq('institute_id', institute_id)
  if (start_date) query = query.gte('attendance_date', start_date)
  if (end_date) query = query.lte('attendance_date', end_date)
  if (department_id) query = query.eq('department_id', department_id)

  const { data: result, error } = await query
  if (error) throw error
  return result
}
handlers.get_class_report = async (supabaseAdmin, data) => {
  const { institute_id, class_id, start_date, end_date } = data
  if (!institute_id || !class_id) throw new Error('institute_id and class_id required')

  const { data: result, error } = await supabaseAdmin.rpc('generate_class_attendance_report', {
    p_institute_id: institute_id,
    p_class_id: class_id,
    p_start_date: start_date || '2000-01-01',
    p_end_date: end_date || '2099-12-31'
  })
  if (error) throw error
  return result
}

handlers.get_student_report = async (supabaseAdmin, data) => {
  const { student_enrolment_id } = data
  if (!student_enrolment_id) throw new Error('student_enrolment_id required')

  const { data: perSubject } = await supabaseAdmin
    .from('student_academic_summaries')
    .select('subject_id, total_lectures_held, total_lectures_attended, subjects(subject_name, subject_code)')
    .eq('student_enrolment_id', student_enrolment_id)

  const { data: overall } = await supabaseAdmin
    .from('student_overall_summaries')
    .select('total_lectures_held, total_lectures_attended')
    .eq('student_enrolment_id', student_enrolment_id)
    .single()

  return {
    per_subject: (perSubject || []).map((s: any) => ({
      subject_id: s.subject_id,
      subject_name: s.subjects?.subject_name || '',
      subject_code: s.subjects?.subject_code || '',
      held: s.total_lectures_held,
      attended: s.total_lectures_attended,
      percentage: s.total_lectures_held > 0 ? Number(((s.total_lectures_attended / s.total_lectures_held) * 100).toFixed(2)) : 0
    })),
    overall: overall ? {
      held: overall.total_lectures_held,
      attended: overall.total_lectures_attended,
      percentage: overall.total_lectures_held > 0 ? Number(((overall.total_lectures_attended / overall.total_lectures_held) * 100).toFixed(2)) : 0
    } : { held: 0, attended: 0, percentage: 0 }
  }
}

handlers.generate_report = async (supabaseAdmin, data) => {
  const { institute_id, report_type, params } = data
  if (!institute_id || !report_type) throw new Error('institute_id and report_type required')

  const { data: cached } = await supabaseAdmin.rpc('get_cached_report', {
    p_institute_id: institute_id,
    p_report_type: report_type,
    p_params: params || {}
  })
  if (cached) return { source: 'cache', data: cached }

  let result: any
  if (report_type === 'CLASS_REPORT') {
    const { data: rpcData, error: rpcError } = await supabaseAdmin.rpc('generate_class_attendance_report', {
      p_institute_id: institute_id,
      p_class_id: params.class_id,
      p_start_date: params.start_date || '2000-01-01',
      p_end_date: params.end_date || '2099-12-31'
    })
    if (rpcError) throw rpcError
    result = rpcData
  } else {
    throw new Error('Unsupported report type: ' + report_type)
  }

  return { source: 'generated', data: result }
}

// ========================================================================
// SYLLABUS PROGRESS HANDLERS
// ========================================================================
handlers.log_syllabus_progress = async (supabaseAdmin, data, caller) => {
  const { teacher_assignment_id, unit_id, progress_date, added_percent, note } = data
  if (!teacher_assignment_id || !unit_id || added_percent === undefined) throw new Error('Missing required fields for progress')

  const { data: assignment } = await supabaseAdmin.from('teacher_assignments').select('profile_id').eq('id', teacher_assignment_id).is('deleted_at', null).single()
  if (!assignment) throw new Error('Invalid teacher assignment.')
  if (assignment.profile_id !== caller.profileId) {
    throw new Error('Forbidden: You are not the assigned teacher for this assignment.')
  }

  const { data: previous } = await supabaseAdmin.from('syllabus_progress')
    .select('total_percent')
    .eq('unit_id', unit_id)
    .eq('teacher_assignment_id', teacher_assignment_id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const prevPercent = previous ? previous.total_percent : 0
  const totalPercent = Math.min(100, Number(prevPercent) + Number(added_percent))

  const { data: progress, error } = await supabaseAdmin.from('syllabus_progress').insert([{
    teacher_assignment_id, unit_id, progress_date, previous_percent: prevPercent, added_percent, total_percent: totalPercent, note
  }]).select().single()
  if (error) throw error
  return progress
}

handlers.delete_progress = async (supabaseAdmin, data, caller) => {
  const { id } = data
  const { data: progress } = await supabaseAdmin.from('syllabus_progress').select('teacher_assignment_id').eq('id', id).single()
  if (!progress) throw new Error('Progress not found')
  const { data: assignment } = await supabaseAdmin.from('teacher_assignments').select('profile_id').eq('id', progress.teacher_assignment_id).single()
  if (!assignment) throw new Error('Assignment not found')
  if (assignment.profile_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You are not the assigned teacher for this progress.')
  }
  const { error } = await supabaseAdmin.from('syllabus_progress').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('id', id)
  if (error) throw error
  return { message: 'Progress deleted', id }
}

// ========================================================================
// UNIT STUDY MATERIALS HANDLERS
// ========================================================================
handlers.create_study_material = async (supabaseAdmin, data, caller) => {
  const { teacher_assignment_id, batch_id, unit_id, material_type, is_exam_important } = data
  const notes_url = data.material_url || data.notes_url
  const notes_title = data.title || data.notes_title || null
  if (!notes_url) throw new Error('material_url (or notes_url) is required')
  const { data: assignment } = await supabaseAdmin.from('teacher_assignments').select('profile_id, institute_id, subject_id, academic_year_id').eq('id', teacher_assignment_id).is('deleted_at', null).single()
  if (!assignment) throw new Error('Invalid teacher assignment.')
  if (assignment.profile_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You are not the assigned teacher for this assignment.')
  }

  const validTypes = ['PPT', 'NOTES', 'EBOOK', 'QUESTION_BANK', 'FORMULA_SHEET', 'LAB_MANUAL', 'VIDEO']
  const cleanType = (material_type && validTypes.includes(material_type.toUpperCase())) ? material_type.toUpperCase() : 'NOTES'

  const payload = {
    institute_id: assignment.institute_id,
    academic_year_id: assignment.academic_year_id || data.academic_year_id || null,
    subject_id: assignment.subject_id,
    teacher_assignment_id,
    batch_id: batch_id || null,
    unit_id,
    notes_title: notes_title ? notes_title.trim() : null,
    notes_url: notes_url.trim(),
    material_type: cleanType,
    is_exam_important: Boolean(is_exam_important),
    author_id: caller.profileId
  }
  const { data: material, error } = await supabaseAdmin.from('unit_study_materials').upsert([payload]).select().single()
  if (error) throw error
  return material
}

handlers.update_study_material = async (supabaseAdmin, data, caller) => {
  const { id, material_type, is_exam_important } = data
  const notes_url = data.material_url || data.notes_url
  const notes_title = data.title !== undefined ? data.title : data.notes_title
  if (!id) throw new Error('Missing study material id')
  const { data: existing } = await supabaseAdmin.from('unit_study_materials').select('author_id').eq('id', id).single()
  if (!existing) throw new Error('Study material not found')
  if (existing.author_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You can only update your own study materials.')
  }

  const updates = {
    updated_at: new Date().toISOString()
  }
  if (notes_title !== undefined) updates.notes_title = notes_title ? notes_title.trim() : null
  if (notes_url !== undefined) updates.notes_url = notes_url.trim()
  if (material_type) {
    const validTypes = ['PPT', 'NOTES', 'EBOOK', 'QUESTION_BANK', 'FORMULA_SHEET', 'LAB_MANUAL', 'VIDEO']
    if (validTypes.includes(material_type.toUpperCase())) {
      updates.material_type = material_type.toUpperCase()
    }
  }
  if (is_exam_important !== undefined) {
    updates.is_exam_important = Boolean(is_exam_important)
  }

  const { data: material, error } = await supabaseAdmin.from('unit_study_materials').update(updates).eq('id', id).select().single()
  if (error) throw error
  return material
}

handlers.delete_study_material = async (supabaseAdmin, data, caller) => {
  const { id } = data
  if (!id) throw new Error('Missing study material id')
  const { data: existing } = await supabaseAdmin.from('unit_study_materials').select('author_id').eq('id', id).single()
  if (!existing) throw new Error('Study material not found')
  if (existing.author_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You can only delete your own study materials.')
  }
  const { error } = await supabaseAdmin.from('unit_study_materials').update({ 
    deleted_at: new Date().toISOString(), 
    deleted_by: caller.profileId 
  }).eq('id', id)
  if (error) throw error
  return { message: 'Study material deleted', id }
}

handlers.create_video = async (supabaseAdmin, data, caller) => {
  const { teacher_assignment_id, batch_id, unit_id, video_title, video_url } = data
  if (!teacher_assignment_id || !unit_id || !video_url) throw new Error('Missing required fields')

  const { data: assignment } = await supabaseAdmin.from('teacher_assignments').select('profile_id, academic_year_id').eq('id', teacher_assignment_id).single()
  if (!assignment) throw new Error('Invalid teacher assignment.')
  if (assignment.profile_id !== caller.profileId) {
    throw new Error('Forbidden: You are not the assigned teacher for this assignment.')
  }

  const payload = {
    institute_id: data.institute_id,
    academic_year_id: assignment.academic_year_id || data.academic_year_id || null,
    teacher_assignment_id,
    batch_id,
    subject_id: data.subject_id,
    unit_id,
    video_title: video_title || 'Untitled Video',
    video_url,
    is_exam_important: data.is_exam_important === true,
    attendance_session_id: data.attendance_session_id || null,
    author_id: caller.profileId
  }
  const { data: video, error } = await supabaseAdmin.from('lecture_videos').upsert([payload]).select().single()
  if (error) throw error
  return video
}

handlers.update_video = async (supabaseAdmin, data, caller) => {
  const { id, video_title, video_url } = data
  if (!id) throw new Error('Missing video id')
  const { data: existing } = await supabaseAdmin.from('lecture_videos').select('author_id').eq('id', id).single()
  if (!existing) throw new Error('Video not found')
  if (existing.author_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You can only update your own videos.')
  }
  const updates: any = {
    video_title,
    video_url,
    updated_at: new Date().toISOString()
  }
  if (data.is_exam_important !== undefined) {
    updates.is_exam_important = data.is_exam_important === true
  }
  if (data.attendance_session_id !== undefined) {
    updates.attendance_session_id = data.attendance_session_id || null
  }
  const { data: video, error } = await supabaseAdmin.from('lecture_videos').update(updates).eq('id', id).select().single()
  if (error) throw error
  return video
}

handlers.delete_video = async (supabaseAdmin, data, caller) => {
  const { id } = data
  const { data: existing } = await supabaseAdmin.from('lecture_videos').select('author_id').eq('id', id).single()
  if (!existing) throw new Error('Video not found')
  if (existing.author_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You can only delete your own videos.')
  }
  const { error } = await supabaseAdmin.from('lecture_videos').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('id', id)
  if (error) throw error
  return { message: 'Video deleted', id }
}

// ========================================================================
// UNIT ASSIGNMENT & EVALUATION HANDLERS
// ========================================================================
handlers.create_assignment = async (supabaseAdmin, data, caller) => {
  const { teacher_assignment_id, batch_id, unit_id, title, description, due_date, attachment_url, has_marks, max_marks } = data
  if (!teacher_assignment_id || !unit_id || !title) throw new Error('Missing required fields (teacher_assignment_id, unit_id, title)')

  const { data: assignment } = await supabaseAdmin
    .from('teacher_assignments')
    .select('profile_id, institute_id, subject_id, academic_year_id')
    .eq('id', teacher_assignment_id)
    .single()

  if (!assignment) throw new Error('Invalid teacher assignment.')
  if (assignment.profile_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You are not the assigned teacher for this assignment.')
  }

  const payload: any = {
    institute_id: assignment.institute_id || data.institute_id,
    academic_year_id: assignment.academic_year_id || data.academic_year_id || null,
    teacher_assignment_id,
    batch_id: batch_id || null,
    subject_id: assignment.subject_id || data.subject_id,
    unit_id,
    title: String(title).trim(),
    description: description || null,
    due_date: due_date || null,
    attachment_url: attachment_url || null,
    has_marks: has_marks === true,
    max_marks: (has_marks === true && max_marks) ? Number(max_marks) : null,
    author_id: caller.profileId
  }

  const { data: result, error } = await supabaseAdmin.from('unit_assignments').insert([payload]).select().single()
  if (error) throw error

  try {
    await supabaseAdmin.from('teacher_points_ledger').insert([{
      profile_id: caller.profileId,
      institute_id: payload.institute_id,
      points: 5,
      action_type: 'ASSIGNMENT_CREATE',
      reference_id: result.id,
      description: `Created assignment: ${payload.title}`
    }])
  } catch (err) {
    console.warn('Teacher points ledger insert skipped:', err)
  }

  return result
}

handlers.update_assignment = async (supabaseAdmin, data, caller) => {
  const { id, title, description, due_date, attachment_url, has_marks, max_marks, batch_id } = data
  if (!id) throw new Error('Missing assignment id')

  const { data: existing } = await supabaseAdmin.from('unit_assignments').select('author_id').eq('id', id).single()
  if (!existing) throw new Error('Assignment not found')
  if (existing.author_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You can only update your own assignments.')
  }

  const updates: any = {
    updated_at: new Date().toISOString()
  }
  if (title !== undefined) updates.title = String(title).trim()
  if (description !== undefined) updates.description = description || null
  if (due_date !== undefined) updates.due_date = due_date || null
  if (attachment_url !== undefined) updates.attachment_url = attachment_url || null
  if (has_marks !== undefined) {
    updates.has_marks = has_marks === true
    updates.max_marks = (has_marks === true && max_marks) ? Number(max_marks) : null
  }
  if (batch_id !== undefined) updates.batch_id = batch_id || null

  const { data: result, error } = await supabaseAdmin.from('unit_assignments').update(updates).eq('id', id).select().single()
  if (error) throw error
  return result
}

handlers.delete_assignment = async (supabaseAdmin, data, caller) => {
  const { id } = data
  if (!id) throw new Error('Missing assignment id')

  const { data: existing } = await supabaseAdmin.from('unit_assignments').select('author_id').eq('id', id).single()
  if (!existing) throw new Error('Assignment not found')
  if (existing.author_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You can only delete your own assignments.')
  }

  const { error } = await supabaseAdmin.from('unit_assignments').update({
    deleted_at: new Date().toISOString(),
    deleted_by: caller.profileId
  }).eq('id', id)
  if (error) throw error
  return { message: 'Assignment deleted', id }
}

handlers.grade_assignment_submissions = async (supabaseAdmin, data, caller) => {
  const { assignment_id, submissions } = data
  if (!assignment_id || !Array.isArray(submissions) || submissions.length === 0) {
    throw new Error('assignment_id and non-empty submissions array required')
  }

  const { data: assignment } = await supabaseAdmin
    .from('unit_assignments')
    .select('id, institute_id, has_marks, max_marks, author_id')
    .eq('id', assignment_id)
    .single()

  if (!assignment) throw new Error('Assignment not found')

  const upsertRows = submissions.map((sub: any) => {
    let marks = sub.marks_obtained !== undefined && sub.marks_obtained !== null && sub.marks_obtained !== ''
      ? Number(sub.marks_obtained)
      : null
    if (marks !== null && assignment.max_marks && marks > Number(assignment.max_marks)) {
      marks = Number(assignment.max_marks)
    }

    const isCompleted = sub.is_completed === true || (marks !== null && marks > 0)

    return {
      assignment_id,
      student_enrolment_id: sub.student_enrolment_id,
      is_completed: isCompleted,
      marks_obtained: assignment.has_marks ? marks : null,
      remarks: sub.remarks || null,
      completed_at: isCompleted ? (sub.completed_at || new Date().toISOString()) : null,
      graded_by: caller.profileId,
      updated_at: new Date().toISOString()
    }
  })

  const { data: result, error } = await supabaseAdmin
    .from('student_assignment_submissions')
    .upsert(upsertRows, { onConflict: 'assignment_id,student_enrolment_id' })
    .select()

  if (error) throw error
  return { message: 'Submissions graded successfully', count: result?.length || upsertRows.length }
}

// ========================================================================
// NOTICE HANDLERS
// ========================================================================
handlers.create_notice = async (supabaseAdmin, data, caller) => {
  const { institute_id, academic_year_id, title, content, attachments, target_roles, target_departments, expires_at } = data
  if (!title || !content) throw new Error('Title and content are required')
  const { data: notice, error } = await supabaseAdmin.from('notices').insert([{
    institute_id,
    academic_year_id: academic_year_id || null,
    author_id: caller.profileId,
    title,
    content,
    attachments: attachments || [],
    target_roles: target_roles || [],
    target_departments: target_departments || [],
    expires_at: expires_at || null,
    is_active: true
  }]).select().single()
  if (error) throw error
  return notice
}

handlers.delete_notice = async (supabaseAdmin, data, caller) => {
  const { notice_id } = data
  const { data: existing } = await supabaseAdmin.from('notices').select('author_id').eq('id', notice_id).single()
  if (!existing) throw new Error('Notice not found')
  if (existing.author_id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You can only delete notices you created.')
  }
  const { data: result, error } = await supabaseAdmin.from('notices').update({
    is_active: false, deleted_at: new Date().toISOString(), deleted_by: caller.profileId
  }).eq('id', notice_id).select().single()
  if (error) throw error
  return result
}

// ========================================================================
// BULK IMPORT HANDLERS
// ========================================================================
handlers.bulk_import_admissions = async (supabaseAdmin, data, caller) => {
  const { institute_id, academic_year_id, role = 'STUDENT', records } = data
  if (!institute_id || !academic_year_id) throw new Error('Missing institute_id or academic_year_id')
  if (!records || !Array.isArray(records)) throw new Error('Invalid records array')
  if (records.length > 100) throw new Error('Maximum 100 records per request')

  let successful = 0, skipped = 0, failed = 0, errors: any[] = []
  const isStudent = role === 'STUDENT'
  const table = isStudent ? 'student_admissions' : 'staff_admissions'

  // 1. Gather all emails and register/admission numbers for set-based lookup
  const cleanEmails = records.map((r: any) => String(r.email || '').trim().toLowerCase()).filter(Boolean)
  const cleanRegNos = records.map((r: any) => {
    const raw = r.register_no || r.admission_no || ''
    return String(raw).trim()
  }).filter(Boolean)

  const existingProfilesMapByEmail = new Map()
  const existingProfilesMapByReg = new Map()

  if (cleanEmails.length > 0 || cleanRegNos.length > 0) {
    const filters = []
    if (cleanEmails.length > 0) filters.push(`email.in.(${cleanEmails.map(e => `"${e}"`).join(',')})`)
    if (cleanRegNos.length > 0) filters.push(`register_no.in.(${cleanRegNos.map(r => `"${r}"`).join(',')})`)

    const { data: foundProfiles } = await supabaseAdmin
      .from('profiles')
      .select('id, email, register_no, auth_user_id')
      .or(filters.join(','))
      .is('deleted_at', null)

    if (foundProfiles) {
      foundProfiles.forEach((p: any) => {
        if (p.email) existingProfilesMapByEmail.set(p.email.toLowerCase(), p)
        if (p.register_no) existingProfilesMapByReg.set(p.register_no, p)
      })
    }
  }

  // 2. Process records with controlled concurrency to prevent CPU spikes
  const CONCURRENCY_LIMIT = 5
  for (let i = 0; i < records.length; i += CONCURRENCY_LIMIT) {
    const chunk = records.slice(i, i + CONCURRENCY_LIMIT)
    await Promise.all(chunk.map(async (row: any, idx: number) => {
      const email = String(row.email || '').trim().toLowerCase()
      const fullName = String(row.full_name || '').trim()
      const regNo = String(row.register_no || row['Register No'] || row['Register_No'] || row['Reg No'] || row.reg_no || '').trim()
      const admissionNo = String(row.admission_no || row['Admission No'] || row['Admission_No'] || row.adm_no || '').trim()
      const identifier = admissionNo || regNo || email || fullName || `Row ${i + idx + 1}`

      try {
        if (!email) throw new Error('Missing email address')
        if (!fullName) throw new Error('Missing full name')
        if (!isValidEmail(email)) throw new Error('Invalid email format')
        if (isStudent) {
          if (!admissionNo) throw new Error('Missing admission_no (strictly compulsory for student bulk admission)')
          if (!regNo) throw new Error('Missing register_no (strictly compulsory for student bulk admission)')
        } else {
          if (!admissionNo && !regNo) throw new Error('Missing staff admission or employee ID')
        }

        // Check if profile exists (by register_no or email)
        const profile = (regNo ? existingProfilesMapByReg.get(regNo) : null) || existingProfilesMapByEmail.get(email)
        let profileId = profile?.id

        if (!profileId) {
          // Provision Auth user & profile (password hashing throttled at 5 concurrent)
          const tempPassword = row.password || 'Pass@123'
          const { data: authUser, error: authErr } = await supabaseAdmin.auth.admin.createUser({
            email,
            password: tempPassword,
            email_confirm: true,
            user_metadata: { full_name: fullName }
          })
          if (authErr) throw new Error('Auth creation failed: ' + authErr.message)

          const { data: newProfile, error: pErr } = await supabaseAdmin.from('profiles').insert([{
            auth_user_id: authUser.user.id,
            full_name: fullName,
            email,
            phone: row.phone || null,
            parent_phone: row.parent_phone || null,
            gender: row.gender || null,
            dob: row.dob || null,
            register_no: regNo || admissionNo || null,
            blood_group: row.blood_group || null,
            aadhaar_no: row.aadhaar_no || null
          }]).select('id, email, register_no').single()

          if (pErr || !newProfile) {
            await supabaseAdmin.auth.admin.deleteUser(authUser.user.id)
            throw new Error('Profile creation failed: ' + (pErr?.message || 'Unknown'))
          }

          profileId = newProfile.id
          if (newProfile.email) existingProfilesMapByEmail.set(newProfile.email.toLowerCase(), newProfile)
          if (newProfile.register_no) existingProfilesMapByReg.set(newProfile.register_no, newProfile)
        } else {
          // Profile exists: update basic contact details if supplied
          const profileUpdate: any = {}
          if (row.phone) profileUpdate.phone = row.phone
          if (row.parent_phone) profileUpdate.parent_phone = row.parent_phone
          if (row.dob) profileUpdate.dob = row.dob
          if (row.gender) profileUpdate.gender = row.gender
          if (!profile.register_no && regNo) profileUpdate.register_no = regNo

          if (Object.keys(profileUpdate).length > 0) {
            await supabaseAdmin.from('profiles').update(profileUpdate).eq('id', profileId)
          }
        }

        // 3. Check if ALREADY admitted for this Academic Year & Institute
        const { data: existingAdm } = await supabaseAdmin
          .from(table)
          .select('id, admission_no, register_no')
          .eq('profile_id', profileId)
          .eq('institute_id', institute_id)
          .eq('academic_year_id', academic_year_id)
          .is('deleted_at', null)
          .maybeSingle()

        if (existingAdm) {
          // Student already admitted for this year: UPDATE their admission & profile with uploaded numbers & details!
          const admUpdatePayload: any = {
            admission_no: admissionNo,
            register_no: regNo || admissionNo,
            snapshot_name: fullName,
            snapshot_email: email,
            status: 'ACTIVE'
          }
          if (isStudent && row.parent_phone) admUpdatePayload.parent_phone = row.parent_phone
          if (!isStudent && role) {
            admUpdatePayload.role = role
            admUpdatePayload.employee_code = regNo || admissionNo || null
          }

          const { error: upErr } = await supabaseAdmin.from(table).update(admUpdatePayload).eq('id', existingAdm.id)
          if (upErr) throw new Error('Update admission failed: ' + upErr.message)

          if (regNo || admissionNo) {
            await supabaseAdmin.from('profiles').update({
              register_no: regNo || admissionNo
            }).eq('id', profileId)
          }

          successful++
          return
        }

        // 4. Insert Admission with the exact Admission No
        const admPayload: any = {
          profile_id: profileId,
          institute_id,
          academic_year_id,
          admission_no: admissionNo,
          register_no: regNo || admissionNo || null,
          snapshot_name: fullName,
          snapshot_email: email,
          status: 'ACTIVE'
        }

        if (isStudent) {
          admPayload.parent_phone = row.parent_phone || null
        } else {
          admPayload.role = role || 'TEACHER'
          admPayload.employee_code = regNo || admissionNo || null
        }

        const { error: admError } = await supabaseAdmin.from(table).insert([admPayload])
        if (admError) throw new Error('Admission failed: ' + admError.message)

        successful++
      } catch (err: any) {
        failed++
        errors.push({ identifier, error: err.message })
      }
    }))
  }

  return { success: true, message: 'Bulk admission completed', successful, skipped, failed, errors }
}

handlers.import_admissions = handlers.bulk_import_admissions

handlers.bulk_import_enrolments = async (supabaseAdmin, data, caller) => {
  const { institute_id, academic_year_id, department_id, class_id, semester_id, batch_ids, subject_ids, enrolment_type, records } = data
  if (!records || !Array.isArray(records)) throw new Error('Invalid records array')
  if (records.length > 100) throw new Error('Maximum 100 records per request')

  let successful = 0, skipped = 0, failed = 0, errors: any[] = []

  const CONCURRENCY_LIMIT = 10;
  for (let i = 0; i < records.length; i += CONCURRENCY_LIMIT) {
    const chunk = records.slice(i, i + CONCURRENCY_LIMIT);
    await Promise.all(chunk.map(async (row: any) => {
      try {
        const admissionNo = (row.admission_no || row['Admission No'] || row['Admission_No'] || row.adm_no || '').toString().trim()
        const rollNo = (row.roll_no || row['Roll No'] || row['Roll_No'] || row.roll || '').toString().trim()
        const pnrNo = (row.pnr_no || row['PNR No'] || row['PNR_No'] || row.pnr || '').toString().trim() || null

        if (!admissionNo) throw new Error('Missing compulsory admission_no')
        if (!rollNo) throw new Error(`Missing compulsory roll_no for student: ${admissionNo}. Roll number is required.`)

        const { data: admData, error: admErr } = await supabaseAdmin.from('student_admissions')
          .select('id')
          .eq('admission_no', admissionNo)
          .eq('institute_id', institute_id)
          .is('deleted_at', null)
          .single()
        if (admErr || !admData) throw new Error('Admission not found for: ' + admissionNo)

        const { data: existing } = await supabaseAdmin.from('student_enrolments').select('id, semester_id').eq('student_admission_id', admData.id).eq('status', 'ACTIVE').is('deleted_at', null).maybeSingle();
        if (existing) {
          if (existing.semester_id === semester_id) {
            skipped++
            return
          }
          await supabaseAdmin.from('student_enrolments').update({ status: 'DROPPED', deleted_at: new Date().toISOString() }).eq('id', existing.id);
        }

        const { data: enrolment, error: enrError } = await supabaseAdmin.from('student_enrolments').insert([{
          student_admission_id: admData.id,
          institute_id,
          academic_year_id,
          department_id,
          class_id,
          semester_id,
          enrolment_type: enrolment_type || 'REGULAR',
          roll_no: rollNo,
          pnr_no: pnrNo,
          status: 'ACTIVE'
        }]).select().single()
        if (enrError) throw new Error('Enrolment Failed: ' + enrError.message)

        if (batch_ids && batch_ids.length > 0) {
          const batchInserts = batch_ids.map((bid: string) => ({ student_enrolment_id: enrolment.id, batch_id: bid }))
          await supabaseAdmin.from('student_batches').insert(batchInserts)
        }
        if (subject_ids && subject_ids.length > 0) {
          const subjectInserts = subject_ids.map((sid: string) => ({ student_enrolment_id: enrolment.id, subject_id: sid }))
          await supabaseAdmin.from('student_subjects').insert(subjectInserts)
        }
        successful++
      } catch (e: any) {
        failed++
        errors.push({ admission_no: row.admission_no, error: e.message })
      }
    }))
  }
  return { success: true, message: 'Bulk enrolment completed.', successful, skipped, failed, errors }
}

handlers.update_enrolment = async (supabaseAdmin, data) => {
  const { enrolment_id, department_id, class_id, semester_id, enrolment_type, roll_no, pnr_no, batch_ids } = data
  if (!enrolment_id || !department_id || !class_id || !semester_id) throw new Error('Missing required fields')

  // Update enrolment
  const { error: enrolError } = await supabaseAdmin.from('student_enrolments').update({
    department_id, class_id, semester_id, enrolment_type, roll_no, pnr_no
  }).eq('id', enrolment_id)

  if (enrolError) throw enrolError

  // Delete old batches
  const now = new Date().toISOString();
  await supabaseAdmin.from('student_batches').update({ deleted_at: now }).eq('student_enrolment_id', enrolment_id).is('deleted_at', null)

  // Insert new batches
  if (batch_ids && batch_ids.length > 0) {
    const batchInserts = batch_ids.map((b_id: string) => ({
      student_enrolment_id: enrolment_id,
      batch_id: b_id
    }))
    const { error: batchError } = await supabaseAdmin.from('student_batches').insert(batchInserts)
    if (batchError) throw batchError
  }

  return { message: 'Enrolment updated' }
}

handlers.update_advanced_enrolment = async (supabaseAdmin, data) => {
  const { enrolment_id, roll_no, pnr_no, subject_ids, batch_ids } = data
  if (!enrolment_id) throw new Error('Missing enrolment_id')

  // Update basic details
  const updatePayload: Record<string, any> = {
    pnr_no: pnr_no || null
  }
  if (roll_no != null && String(roll_no).trim() !== '') {
    updatePayload.roll_no = String(roll_no).trim()
  }

  const { error: enrolError } = await supabaseAdmin.from('student_enrolments').update(updatePayload).eq('id', enrolment_id)

  if (enrolError) throw enrolError

  // Delete old subjects and batches
  const now = new Date().toISOString();
  await Promise.all([
    supabaseAdmin.from('student_subjects').update({ deleted_at: now }).eq('student_enrolment_id', enrolment_id).is('deleted_at', null),
    supabaseAdmin.from('student_batches').update({ deleted_at: now }).eq('student_enrolment_id', enrolment_id).is('deleted_at', null)
  ])

  // Insert new subjects
  if (subject_ids && subject_ids.length > 0) {
    const subjectInserts = subject_ids.map((s_id: string) => ({
      student_enrolment_id: enrolment_id,
      subject_id: s_id
    }))
    const { error: subjError } = await supabaseAdmin.from('student_subjects').insert(subjectInserts)
    if (subjError) throw subjError
  }

  // Insert new batches
  if (batch_ids && batch_ids.length > 0) {
    const batchInserts = batch_ids.map((b_id: string) => ({
      student_enrolment_id: enrolment_id,
      batch_id: b_id
    }))
    const { error: batchError } = await supabaseAdmin.from('student_batches').insert(batchInserts)
    if (batchError) throw batchError
  }

  return { success: true }
}

// ========================================================================
// GENERIC RECORD OPERATIONS
// ========================================================================
const ALLOWED_UPDATE_TABLES = [
  'institutes', 'academic_years', 'departments', 'classes', 'semesters', 'subjects', 'batches',
  'student_admissions', 'staff_admissions', 'student_enrolments', 'teacher_assignments',
  'syllabus_units', 'syllabus_topics', 'syllabus_progress', 'unit_study_materials', 'lecture_videos', 'notices', 'student_resumes'
]

const ALLOWED_DELETE_TABLES = ALLOWED_UPDATE_TABLES

async function checkRecordScope(supabaseAdmin: any, table: string, id: string, caller: any): Promise<void> {
  if (caller.role === 'SUPERADMIN') return

  const { data: record, error } = await supabaseAdmin
    .from(table)
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single()
  if (error || !record) {
    throw new Error('Record not found or you don\'t have permission to access it.')
  }

  if (record.institute_id && !caller.instituteIds.includes(record.institute_id)) {
    throw new Error('Forbidden: Record belongs to a different institute.')
  }

  if (caller.role === 'ADMIN' || caller.role === 'HOD') {
    const deptId = record.department_id || record.departmentId
    if (deptId && !caller.departmentIds.includes(deptId)) {
      throw new Error('Forbidden: Record belongs to a department you are not assigned to.')
    }
  }
}

handlers.update_record = async (supabaseAdmin, data, caller) => {
  const { table, id, payload } = data
  if (!table || !id || !payload) throw new Error('Missing table, id, or payload')
  if (!ALLOWED_UPDATE_TABLES.includes(table)) {
    throw new Error(`Forbidden: Updates on table '${table}' are not allowed via generic handler.`)
  }
  await checkRecordScope(supabaseAdmin, table, id, caller)
  // Prevent role escalation via staff_admissions
  if (table === 'staff_admissions' && payload.role) {
    const targetRank = RANK_MAP[payload.role] || 99
    if (targetRank <= caller.rank) {
      throw new Error(`Forbidden: You cannot set role '${payload.role}' (same or higher rank).`)
    }
    if (['ADMIN', 'HOD'].includes(caller.role) && !['TEACHER', 'STUDENT'].includes(payload.role)) {
      throw new Error(`Forbidden: ${caller.role} can only assign TEACHER or STUDENT role.`)
    }
  }
  if (table === 'academic_years' && payload.is_current === true) {
    const { data: curYear } = await supabaseAdmin.from('academic_years').select('institute_id').eq('id', id).maybeSingle()
    if (curYear?.institute_id) {
      await supabaseAdmin.from('academic_years').update({ is_current: false }).eq('institute_id', curYear.institute_id).neq('id', id)
    }
  }
  if (table === 'semesters' && payload.is_current === true) {
    const { data: curSem } = await supabaseAdmin.from('semesters').select('class_id').eq('id', id).maybeSingle()
    if (curSem?.class_id) {
      await supabaseAdmin.from('semesters').update({ is_current: false }).eq('class_id', curSem.class_id).neq('id', id)
    }
  }
  const { data: result, error } = await supabaseAdmin.from(table).update({ ...payload, updated_at: new Date().toISOString() }).eq('id', id).select()
  if (error) throw error
  if (table === 'syllabus_topics' && result && result.length > 0) {
    const uId = result[0].unit_id
    if (uId) {
      const { data: remTopics } = await supabaseAdmin.from('syllabus_topics').select('id, is_completed').eq('unit_id', uId).is('deleted_at', null)
      const total = remTopics ? remTopics.length : 0
      const comp = remTopics ? remTopics.filter((t: any) => t.is_completed).length : 0
      const pct = total > 0 ? Number(((comp / total) * 100).toFixed(2)) : 0
      await supabaseAdmin.from('syllabus_units').update({ total_topics: total, completed_topics: comp, current_percent: pct, updated_at: new Date().toISOString() }).eq('id', uId)
    }
  }
  return result[0]
}

handlers.soft_delete_record = async (supabaseAdmin, data, caller) => {
  const { table, id } = data
  if (!table || !id) throw new Error('Missing table or id')
  if (!ALLOWED_DELETE_TABLES.includes(table)) {
    throw new Error(`Forbidden: Deletes on table '${table}' are not allowed via generic handler.`)
  }
  await checkRecordScope(supabaseAdmin, table, id, caller)
  const { data: result, error } = await supabaseAdmin.from(table).update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('id', id).select()
  if (error) throw error
  if (table === 'syllabus_topics' && result && result.length > 0) {
    const uId = result[0].unit_id
    if (uId) {
      const { data: remTopics } = await supabaseAdmin.from('syllabus_topics').select('id, is_completed').eq('unit_id', uId).is('deleted_at', null)
      const total = remTopics ? remTopics.length : 0
      const comp = remTopics ? remTopics.filter((t: any) => t.is_completed).length : 0
      const pct = total > 0 ? Number(((comp / total) * 100).toFixed(2)) : 0
      await supabaseAdmin.from('syllabus_units').update({ total_topics: total, completed_topics: comp, current_percent: pct, updated_at: new Date().toISOString() }).eq('id', uId)
    }
  }
  return result[0]
}

handlers.delete_record = handlers.soft_delete_record

// ========================================================================
// RECOVERY HANDLERS
// ========================================================================
handlers.list_deleted_records = async (supabaseAdmin, data, caller) => {
  const { table, institute_id, department_id, page = 1, limit = 50 } = data
  if (!table) throw new Error('Missing table')
  if (!ALLOWED_DELETE_TABLES.includes(table)) {
    throw new Error(`Forbidden: Cannot list deleted records from table '${table}'`)
  }

  let query = supabaseAdmin.from(table).select('*', { count: 'exact' })
    .is('deleted_at', 'not null')
    .order('deleted_at', { ascending: false })

  if (caller.role !== 'SUPERADMIN') {
    if (caller.instituteIds.length === 0) throw new Error('Institute scope required')
    query = query.in('institute_id', caller.instituteIds)
    if (['ADMIN', 'HOD'].includes(caller.role)) {
      if (department_id) {
        if (!caller.departmentIds.includes(department_id)) {
          throw new Error('Forbidden: Department not in your scope')
        }
        query = query.eq('department_id', department_id)
      } else {
        query = query.in('department_id', caller.departmentIds)
      }
    }
  } else {
    if (institute_id) query = query.eq('institute_id', institute_id)
    if (department_id) query = query.eq('department_id', department_id)
  }

  const from = (page - 1) * limit
  const to = from + limit - 1
  const { data: records, error, count } = await query.range(from, to)
  if (error) throw error
  return { records, total: count }
}

handlers.restore_record = async (supabaseAdmin, data, caller) => {
  const { table, id } = data
  if (!table || !id) throw new Error('Missing table or id')
  if (!ALLOWED_DELETE_TABLES.includes(table)) {
    throw new Error(`Forbidden: Cannot restore record from table '${table}'`)
  }
  await checkRecordScope(supabaseAdmin, table, id, caller)
  const { data: result, error } = await supabaseAdmin.from(table).update({ deleted_at: null, deleted_by: null }).eq('id', id).select()
  if (error) throw error
  if (table === 'syllabus_topics' && result && result.length > 0) {
    const uId = result[0].unit_id
    if (uId) {
      const { data: remTopics } = await supabaseAdmin.from('syllabus_topics').select('id, is_completed').eq('unit_id', uId).is('deleted_at', null)
      const total = remTopics ? remTopics.length : 0
      const comp = remTopics ? remTopics.filter((t: any) => t.is_completed).length : 0
      const pct = total > 0 ? Number(((comp / total) * 100).toFixed(2)) : 0
      await supabaseAdmin.from('syllabus_units').update({ total_topics: total, completed_topics: comp, current_percent: pct, updated_at: new Date().toISOString() }).eq('id', uId)
    }
  }
  return result[0]
}

// ========================================================================
// PROFILE HANDLERS
// ========================================================================
handlers.update_profile = async (supabaseAdmin, data, caller) => {
  const { id, payload } = data
  if (!id || !payload) throw new Error('Missing id or payload')
  if (id !== caller.profileId && caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: You can only update your own profile.')
  }
  const { auth_user_id, register_no, created_at, deleted_at, ...safePayload } = payload
  const { data: result, error } = await supabaseAdmin.from('profiles').update({ ...safePayload, updated_at: new Date().toISOString() }).eq('id', id).select()
  if (error) throw error
  return result[0]
}

handlers.delete_profile = async (supabaseAdmin, data, caller) => {
  const { id } = data
  if (!id) throw new Error('Missing id')
  if (caller.role !== 'SUPERADMIN') {
    throw new Error('Forbidden: Only Superadmin can delete profiles.')
  }
  const { data: result, error } = await supabaseAdmin.from('profiles').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('id', id).select()
  if (error) throw error
  return result[0]
}

// ========================================================================
// ADMIN-SPECIFIC DELETE HANDLERS
// ========================================================================
handlers.delete_department_assignment = async (supabaseAdmin, data, caller) => {
  const { id } = data
  if (!id) throw new Error('Missing assignment id')
  const { data: assignment, error } = await supabaseAdmin.from('department_assignments').select('*').eq('id', id).single()
  if (error || !assignment) throw new Error('Assignment not found')

  if (caller.role === 'SUPERADMIN' || ['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) {
  } else if (['ADMIN', 'HOD'].includes(caller.role)) {
    if (!caller.departmentIds.includes(assignment.department_id)) {
      throw new Error('Forbidden: You cannot delete assignments in departments you do not manage.')
    }
  } else {
    throw new Error('Forbidden: You are not allowed to delete department assignments.')
  }

  await supabaseAdmin.from('department_assignments').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('id', id)
  return { message: 'Department assignment deleted', id }
}

handlers.delete_teacher_assignment = async (supabaseAdmin, data, caller) => {
  const { id } = data
  if (!id) throw new Error('Missing assignment id')
  const { data: assignment, error } = await supabaseAdmin.from('teacher_assignments').select('*').eq('id', id).single()
  if (error || !assignment) throw new Error('Assignment not found')

  if (caller.role === 'SUPERADMIN' || ['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) {
  } else if (['ADMIN', 'HOD'].includes(caller.role)) {
    if (!caller.departmentIds.includes(assignment.department_id)) {
      throw new Error('Forbidden: You cannot delete teacher assignments in departments you do not manage.')
    }
  } else {
    throw new Error('Forbidden: You are not allowed to delete teacher assignments.')
  }

  await supabaseAdmin.from('teacher_assignments').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('id', id)
  return { message: 'Teacher assignment deleted', id }
}

handlers.delete_student_enrolment = async (supabaseAdmin, data, caller) => {
  const { id } = data
  if (!id) throw new Error('Missing enrolment id')
  const { data: enrolment, error } = await supabaseAdmin.from('student_enrolments').select('*').eq('id', id).single()
  if (error || !enrolment) throw new Error('Enrolment not found')

  if (caller.role === 'SUPERADMIN' || ['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) {
  } else if (['ADMIN', 'HOD'].includes(caller.role)) {
    if (!caller.departmentIds.includes(enrolment.department_id)) {
      throw new Error('Forbidden: You cannot delete enrolments in departments you do not manage.')
    }
  } else {
    throw new Error('Forbidden: You are not allowed to delete student enrolments.')
  }

  await supabaseAdmin.from('student_enrolments').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('id', id)
  return { message: 'Student enrolment deleted', id }
}

handlers.delete_staff_admission = async (supabaseAdmin, data, caller) => {
  const { id } = data
  if (!id) throw new Error('Missing admission id')
  const { data: admission, error } = await supabaseAdmin.from('staff_admissions').select('*').eq('id', id).single()
  if (error || !admission) throw new Error('Admission not found')

  if (caller.role === 'SUPERADMIN' || ['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) {
  } else if (['ADMIN', 'HOD'].includes(caller.role)) {
    throw new Error('Forbidden: Only Trustee, Principal, or Vice Principal can delete staff admissions.')
  } else {
    throw new Error('Forbidden: You are not allowed to delete staff admissions.')
  }

  await supabaseAdmin.from('staff_admissions').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('id', id)
  return { message: 'Staff admission deleted', id }
}

handlers.delete_student_admission = async (supabaseAdmin, data, caller) => {
  const { id } = data
  if (!id) throw new Error('Missing admission id')
  const { data: admission, error } = await supabaseAdmin.from('student_admissions').select('*').eq('id', id).single()
  if (error || !admission) throw new Error('Admission not found')

  if (caller.role === 'SUPERADMIN' || ['TRUSTEE', 'PRINCIPAL', 'DEAN', 'VICE_PRINCIPAL'].includes(caller.role)) {
  } else if (['ADMIN', 'HOD'].includes(caller.role)) {
    if (!caller.departmentIds.includes(admission.department_id)) {
      throw new Error('Forbidden: You cannot delete student admissions in departments you do not manage.')
    }
  } else {
    throw new Error('Forbidden: You are not allowed to delete student admissions.')
  }

  await supabaseAdmin.from('student_admissions').update({ deleted_at: new Date().toISOString(), deleted_by: caller.profileId }).eq('id', id)
  return { message: 'Student admission deleted', id }
}



// ========================================================================
// MAINTENANCE HANDLERS (used by cron — manual or edge function cron)
// ========================================================================
handlers.refresh_materialized_views = async (supabaseAdmin) => {
  const { error } = await supabaseAdmin.rpc('refresh_attendance_materialized_views')
  if (error) throw error
  return { message: 'Materialized views refreshed.' }
}

handlers.cleanup_report_cache = async (supabaseAdmin) => {
  const { data: count, error } = await supabaseAdmin.rpc('cleanup_expired_cache')
  if (error) throw error
  return { message: 'Cache cleaned.', deleted: count }
}

// ========================================================================
// FEEDBACK HANDLERS
// ========================================================================
handlers.submit_feedback = async (supabaseAdmin, data, caller) => {
  const { campaign_id, teacher_assignment_id, responses } = data;

  if (!campaign_id || !teacher_assignment_id || !responses || !Array.isArray(responses)) {
    throw new Error('Missing required feedback data (campaign_id, teacher_assignment_id, responses)');
  }

  // 1. Verify campaign is active
  const { data: campaign, error: campErr } = await supabaseAdmin
    .from('feedback_campaigns')
    .select('id, expires_at, is_active')
    .eq('id', campaign_id)
    .single();

  if (campErr || !campaign) throw new Error('Invalid campaign');
  if (!campaign.is_active || new Date(campaign.expires_at) < new Date()) {
    throw new Error('Campaign is closed or expired');
  }

  // 2. Fetch the target teacher assignment
  const { data: assignment, error: assignErr } = await supabaseAdmin
    .from('teacher_assignments')
    .select('subject_id, batch_id, academic_year_id')
    .eq('id', teacher_assignment_id)
    .eq('status', 'ACTIVE')
    .single();

  if (assignErr || !assignment) throw new Error('Invalid or inactive teacher assignment');

  // 3. Fetch student's active enrolment in that academic year
  const { data: enrolment, error: enrolErr } = await supabaseAdmin
    .from('student_enrolments')
    .select('id')
    .eq('student_admission_id', (
      await supabaseAdmin.from('student_admissions').select('id').eq('profile_id', caller.profileId).eq('academic_year_id', assignment.academic_year_id).single()
    ).data?.id)
    .eq('status', 'ACTIVE')
    .single();

  if (enrolErr || !enrolment) throw new Error('You are not actively enrolled in this academic year.');

  // 4. Validate EXACT match for subject AND batch (100% Match Rule)
  const { data: subjMatch } = await supabaseAdmin
    .from('student_subjects')
    .select('id')
    .eq('student_enrolment_id', enrolment.id)
    .eq('subject_id', assignment.subject_id)
    .single();

  if (!subjMatch) throw new Error('You are not assigned to this subject.');

  const { data: batchMatch } = await supabaseAdmin
    .from('student_batches')
    .select('id')
    .eq('student_enrolment_id', enrolment.id)
    .eq('batch_id', assignment.batch_id)
    .single();

  if (!batchMatch) throw new Error('You are not assigned to this specific batch. 100% match required.');

  // 5. Check if already submitted
  const { data: existing } = await supabaseAdmin
    .from('feedback_responses')
    .select('id')
    .eq('campaign_id', campaign_id)
    .eq('student_profile_id', caller.profileId)
    .eq('teacher_assignment_id', teacher_assignment_id)
    .limit(1);

  if (existing && existing.length > 0) {
    throw new Error('You have already submitted feedback for this teacher in this campaign.');
  }

  // 6. Build insertion payload
  const insertPayload = responses.map(r => ({
    campaign_id,
    question_id: r.question_id,
    student_profile_id: caller.profileId,
    teacher_assignment_id,
    response_value: r.response_value !== undefined ? r.response_value : null,
    response_text: r.response_text !== undefined ? r.response_text : null,
    response_boolean: r.response_boolean !== undefined ? r.response_boolean : null,
    response_option: r.response_option !== undefined ? r.response_option : null
  }))

  // 7. Insert responses
  const { error: insertErr } = await supabaseAdmin.from('feedback_responses').insert(insertPayload);
  if (insertErr) throw insertErr;

  return { message: 'Feedback submitted successfully' };
}

// ========================================================================
// API SETTINGS
// ========================================================================
handlers.upsert_institute_settings = async (supabaseAdmin, data, caller) => {
  const { institute_id, fast2sms_api_key, fast2sms_sender_id, whatsapp_template_id } = data
  if (!institute_id) throw new Error('institute_id is required.')

  const { data: existing } = await supabaseAdmin.from('institute_settings').select('id').eq('institute_id', institute_id).is('deleted_at', null).maybeSingle()

  if (existing) {
    const { data: result, error } = await supabaseAdmin.from('institute_settings').update({
      fast2sms_api_key, fast2sms_sender_id, whatsapp_template_id, updated_at: new Date().toISOString(), updated_by: caller.profileId
    }).eq('id', existing.id).select()
    if (error) throw error
    return result[0]
  } else {
    const { data: result, error } = await supabaseAdmin.from('institute_settings').insert([{
      institute_id, fast2sms_api_key, fast2sms_sender_id, whatsapp_template_id, created_by: caller.profileId
    }]).select()
    if (error) throw error
    return result[0]
  }
}

// ========================================================================
// NOTIFICATIONS (WhatsApp)
// ========================================================================
handlers.send_absentee_whatsapp = async (supabaseAdmin, data, caller) => {
  const { date, students, institute_id } = data;
  if (!date || !students || !Array.isArray(students) || students.length === 0) throw new Error('Invalid payload');

  let instituteId = institute_id || null;
  if (!instituteId) {
    if (caller.instituteIds && caller.instituteIds.length > 0) {
      instituteId = caller.instituteIds[0];
    } else {
      // Fallback for SUPERADMIN or single-institute setups
      const { data: instData } = await supabaseAdmin.from('institutes').select('id').is('deleted_at', null).limit(1).maybeSingle();
      instituteId = instData?.id;
    }
  }

  if (!instituteId) throw new Error("Could not determine Institute ID for these students.");

  // Fetch settings for this institute
  const { data: settings, error: settingsError } = await supabaseAdmin.from('institute_settings').select('*').eq('institute_id', instituteId).is('deleted_at', null).maybeSingle();

  if (settingsError) throw new Error("Failed to fetch API settings: " + settingsError.message);
  if (!settings || !settings.fast2sms_api_key || !settings.whatsapp_template_id) {
    throw new Error("Fast2SMS API Key or Template ID is missing! Please configure them in the Messenger -> API Settings.");
  }

  const FAST2SMS_API_KEY = settings.fast2sms_api_key;
  const WHATSAPP_TEMPLATE_ID = settings.whatsapp_template_id;
  const FAST2SMS_SENDER_ID = settings.fast2sms_sender_id || "FTWSMS";

  const results = [];
  
  // FIXED: Process in concurrent batches of 5 to prevent Edge Function timeout (max 30s)
  // while still being gentle enough to avoid Fast2SMS "Too Many Requests" rate limits.
  const BATCH_SIZE = 5;
  for (let i = 0; i < students.length; i += BATCH_SIZE) {
    const batch = students.slice(i, i + BATCH_SIZE);
    
    const batchPromises = batch.map(async (student, batchIndex) => {
      const globalIndex = i + batchIndex;
      const { name, roll, parentPhone, subjects } = student;

      // Clean the phone number (remove everything except digits)
      let phoneStr = String(parentPhone || '').replace(/\D/g, '');
      if (phoneStr.length > 10 && phoneStr.startsWith('91')) phoneStr = phoneStr.slice(2);

      if (phoneStr.length !== 10) {
        return { index: globalIndex, success: false, error: 'Invalid 10-digit phone number.' };
      }

      try {
        // Template Variables
        const vars = [
          name.substring(0, 30),
          String(roll).substring(0, 15),
          date,
          (subjects || []).join(', ').substring(0, 50)
        ];

        const urlParams = new URLSearchParams({
          authorization: FAST2SMS_API_KEY,
          phone_number_id: FAST2SMS_SENDER_ID,
          message_id: WHATSAPP_TEMPLATE_ID,
          variables_values: vars.join('|'),
          numbers: phoneStr
        });

        const resp = await fetch(`${FAST2SMS_URL}?${urlParams.toString()}`, {
          method: 'GET'
        });

        const resJson = await resp.json();
        if (resJson.return === true || resJson.status_code === 200 || resJson.message === "Successfully Send") {
          return { index: globalIndex, success: true };
        } else {
          const errorMsg = resJson.message || JSON.stringify(resJson);
          return { index: globalIndex, success: false, error: `Fast2SMS Error: ${errorMsg}` };
        }
      } catch (err) {
        return { index: globalIndex, success: false, error: err.message };
      }
    });

    // Await the entire batch to finish before moving to the next chunk
    const batchResults = await Promise.all(batchPromises);
    results.push(...batchResults);
  }

  return { success: true, results };
}

// ========================================================================
// API SETTINGS HANDLERS
// ========================================================================
handlers.upsert_institute_settings = async (supabaseAdmin, data, caller) => {
  const { institute_id, fast2sms_api_key, fast2sms_sender_id, whatsapp_template_id } = data

  if (!institute_id) throw new Error('Institute ID is required.')

  // Check if it exists
  const { data: existing } = await supabaseAdmin.from('institute_settings').select('id').eq('institute_id', institute_id).maybeSingle()

  if (existing) {
    const { error } = await supabaseAdmin.from('institute_settings')
      .update({ fast2sms_api_key, fast2sms_sender_id, whatsapp_template_id, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
    if (error) throw error
  } else {
    const { error } = await supabaseAdmin.from('institute_settings')
      .insert([{ institute_id, fast2sms_api_key, fast2sms_sender_id, whatsapp_template_id }])
    if (error) throw error
  }

  return { message: 'Settings saved.' }
}

// ========================================================================
// BULK ASSIGN HANDLERS
// ========================================================================
handlers.bulk_assign_batch = async (supabaseAdmin, data, caller) => {
  const { p_enrolment_ids, p_batch_id } = data
  if (!p_enrolment_ids || !p_batch_id) throw new Error('Missing parameters.')
  
  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from('student_batches')
    .select('student_enrolment_id')
    .eq('batch_id', p_batch_id)
    .in('student_enrolment_id', p_enrolment_ids)
    .is('deleted_at', null)
  
  if (fetchErr) throw fetchErr

  const existingIds = new Set(existing.map((e: any) => e.student_enrolment_id))
  const toInsert = p_enrolment_ids.filter((id: string) => !existingIds.has(id)).map((id: string) => ({
    student_enrolment_id: id,
    batch_id: p_batch_id
  }))

  if (toInsert.length > 0) {
    const { error } = await supabaseAdmin.from('student_batches').insert(toInsert)
    if (error) throw error
  }
  
  return { success: true, inserted: toInsert.length }
}

handlers.bulk_assign_subjects = async (supabaseAdmin, data, caller) => {
  const { p_enrolment_ids, p_subject_ids } = data
  if (!p_enrolment_ids || !p_subject_ids || p_subject_ids.length === 0) throw new Error('Missing parameters.')
  
  const { data: existing, error: fetchErr } = await supabaseAdmin
    .from('student_subjects')
    .select('student_enrolment_id, subject_id')
    .in('subject_id', p_subject_ids)
    .in('student_enrolment_id', p_enrolment_ids)
    .is('deleted_at', null)
  
  if (fetchErr) throw fetchErr

  const existingSet = new Set(existing.map((e: any) => `${e.student_enrolment_id}_${e.subject_id}`))
  
  const toInsert: any[] = []
  for (const enrolId of p_enrolment_ids) {
    for (const subId of p_subject_ids) {
      if (!existingSet.has(`${enrolId}_${subId}`)) {
        toInsert.push({ student_enrolment_id: enrolId, subject_id: subId })
      }
    }
  }

  if (toInsert.length > 0) {
    const { error } = await supabaseAdmin.from('student_subjects').insert(toInsert)
    if (error) throw error
  }
  
  return { success: true, inserted: toInsert.length }
}

// ========================================================================
// MAIN HANDLER
// ========================================================================
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('No Authorization header provided.')

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const caller = await getCaller(supabaseAdmin, authHeader)

    const payload = await req.json()
    const action = payload.action
    const data = payload.data || payload

    if (!action) throw new Error('Missing action')

    const handler = handlers[action]
    if (!handler) throw new Error(`Unsupported action: ${action}`)

    const bulkableActions = [
      'create_institute', 'create_academic_year', 'create_department', 
      'create_class', 'create_semester', 'create_batch', 
      'create_subject', 'create_syllabus_unit', 'create_syllabus_topic'
    ];

    let result;
    if (Array.isArray(data)) {
      result = [];
      for (const item of data) {
        canPerform(action, caller, item);
      }
      
      if (bulkableActions.includes(action)) {
        result = await handler(supabaseAdmin, data, caller);
        const recordIds = result ? result.map((r: any) => r.id) : 'bulk_insert';
        await logAudit(supabaseAdmin, action, recordIds, action, caller.profileId, data);
      } else {
        for (const item of data) {
          const res = await handler(supabaseAdmin, item, caller);
          await logAudit(supabaseAdmin, action, res?.id || 'bulk_item', action, caller.profileId, item);
          result.push(res);
        }
      }
    } else {
      canPerform(action, caller, data);
      result = await handler(supabaseAdmin, data, caller);
      await logAudit(supabaseAdmin, action, result?.id || 'bulk', action, caller.profileId, data);
    }

    return new Response(JSON.stringify({ success: true, data: result }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error: any) {
    console.error('Error:', error.message)
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  }
})
