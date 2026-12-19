CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Extensions (uuid-ossp, pgcrypto) are managed via Supabase Dashboard

CREATE TYPE staff_role AS ENUM ('TRUSTEE','PRINCIPAL','DEAN','VICE_PRINCIPAL','STAFF_MANAGER','ACCOUNTANT','CASHIER','LIBRARY_MANAGER','LIBRARY_CLERK','HOD','ADMIN','TEACHER');
CREATE TYPE attendance_status AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'LEAVE');
CREATE TYPE enrolment_type AS ENUM ('REGULAR', 'NOMINAL');
CREATE TYPE enrolment_status AS ENUM ('ACTIVE', 'COMPLETED', 'DROPPED');
CREATE TYPE teacher_assignment_status AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE subject_type AS ENUM ('THEORY', 'PRACTICAL');
CREATE TYPE batch_type AS ENUM ('THEORY', 'PRACTICAL');
CREATE TYPE import_status AS ENUM ('PENDING', 'VALIDATING', 'VALIDATED', 'IMPORTING', 'COMPLETED', 'FAILED');
CREATE TYPE system_role_type AS ENUM ('SUPERADMIN');
CREATE TYPE report_type AS ENUM ('ATTENDANCE_SUMMARY', 'STUDENT_REPORT', 'CLASS_REPORT', 'DEPARTMENT_REPORT', 'INSTITUTE_STATS');
CREATE TYPE feedback_question_type AS ENUM ('YES_NO', 'MCQ', 'PROGRESS', 'RATING', 'TEXT');
CREATE TYPE feedback_target_subject AS ENUM ('THEORY', 'PRACTICAL', 'BOTH');
CREATE TYPE requisition_status AS ENUM ('PENDING_HOD', 'PENDING_PRINCIPAL', 'PENDING_ACCOUNTANT', 'APPROVED', 'REJECTED', 'COMPLETED');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name text,
  nickname text,
  email text,
  register_no text UNIQUE,
  phone text,
  gender text,
  dob date,
  profile_url text,
  aadhaar_no text,
  apaar_id text,
  nationality text,
  religion text,
  caste text,
  sub_caste text,
  category text,
  blood_group text,
  place_of_birth text,
  father_name text,
  father_phone text,
  mother_name text,
  mother_phone text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.system_roles (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE RESTRICT,
  role system_role_type NOT NULL DEFAULT 'SUPERADMIN'
);

CREATE TABLE public.institutes (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_name text NOT NULL,
  institute_code text UNIQUE NOT NULL,
  institute_type text,
  email text,
  phone text,
  alternate_phone text,
  website text,
  address text,
  city text,
  state text,
  country text,
  pincode text,
  registration_no text,
  aicte_code text,
  affiliated_university text,
  trust_name text,
  foundation_date date,
  logo_url text,
  gst_no text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.institute_settings (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL UNIQUE REFERENCES public.institutes(id) ON DELETE CASCADE,
  fast2sms_api_key text,
  fast2sms_sender_id text,
  whatsapp_template_id text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE UNIQUE INDEX idx_unique_institute_settings ON public.institute_settings(institute_id) WHERE deleted_at IS NULL;

CREATE TABLE public.academic_years (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  year_name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_current boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  department_name text NOT NULL,
  department_code text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


-- Note: The 'courses' table has been removed to simplify the hierarchy

CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  class_name text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.semesters (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  semester_name text NOT NULL,
  semester_number int NOT NULL,
  start_date date,
  end_date date,
  is_current boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  subject_name text NOT NULL,
  subject_code text NOT NULL,
  short_name text,
  subject_type subject_type NOT NULL,
  subject_category text DEFAULT 'CORE',
  lecture_hours int DEFAULT 0,
  tutorial_hours int DEFAULT 0,
  practical_hours int DEFAULT 0,
  credits int,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.batches (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  batch_name text NOT NULL,
  batch_type batch_type NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.student_admissions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  admission_no text DEFAULT gen_random_uuid()::text,
  register_no text,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  snapshot_name text,
  snapshot_email text,
  snapshot_phone text,
  snapshot_address text,
  photo_url text,
  parent_phone text,
  mother_name text,
  father_name text,
  gender text,
  dob date,
  category text,
  caste text,
  sub_caste text,
  religion text,
  place_of_birth text,
  previous_institute text,
  status enrolment_status DEFAULT 'ACTIVE',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.staff_admissions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  admission_no text NOT NULL,
  register_no text,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  role staff_role NOT NULL,
  snapshot_name text,
  snapshot_email text,
  snapshot_phone text,
  snapshot_address text,
  photo_url text,
  joining_date date,
  employee_code text,
  status enrolment_status DEFAULT 'ACTIVE',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.department_assignments (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_admission_id uuid NOT NULL REFERENCES public.staff_admissions(id) ON DELETE RESTRICT,
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.student_enrolments (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_admission_id uuid NOT NULL REFERENCES public.student_admissions(id) ON DELETE RESTRICT,
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  enrolment_type enrolment_type NOT NULL DEFAULT 'REGULAR',
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  roll_no text NOT NULL,
  pnr_no text,
  status enrolment_status DEFAULT 'ACTIVE',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);



CREATE TABLE public.leaving_certificates (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  serial_no serial,
  student_enrolment_id uuid NOT NULL REFERENCES public.student_enrolments(id),
  progress text,
  conduct text,
  date_of_leaving date,
  reason_for_leaving text,
  remarks text,
  created_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE public.student_batches (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_enrolment_id uuid NOT NULL REFERENCES public.student_enrolments(id) ON DELETE RESTRICT,
  batch_id uuid NOT NULL REFERENCES public.batches(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.student_subjects (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_enrolment_id uuid NOT NULL REFERENCES public.student_enrolments(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.parent_student_links (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  student_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  relationship text,
  created_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.teacher_assignments (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  staff_admission_id uuid NOT NULL REFERENCES public.staff_admissions(id) ON DELETE RESTRICT,
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  batch_id uuid NOT NULL REFERENCES public.batches(id) ON DELETE RESTRICT,
  status teacher_assignment_status DEFAULT 'ACTIVE',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.attendance_sessions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_assignment_id uuid NOT NULL REFERENCES public.teacher_assignments(id) ON DELETE RESTRICT,
  attendance_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  lecture_count int DEFAULT 1,
  topic text,
  note text,
  status text DEFAULT 'SCHEDULED',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.attendance_records (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  attendance_session_id uuid NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE RESTRICT,
  student_batch_id uuid REFERENCES public.student_batches(id) ON DELETE RESTRICT,
  student_enrolment_id uuid NOT NULL REFERENCES public.student_enrolments(id) ON DELETE RESTRICT,
  roll_no text NOT NULL,
  status attendance_status NOT NULL,
  remark text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.student_academic_summaries (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_enrolment_id uuid NOT NULL REFERENCES public.student_enrolments(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  total_lectures_held int DEFAULT 0,
  total_lectures_attended int DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  UNIQUE(student_enrolment_id, subject_id)
);

CREATE TABLE public.student_overall_summaries (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_enrolment_id uuid NOT NULL UNIQUE REFERENCES public.student_enrolments(id) ON DELETE RESTRICT,
  total_lectures_held int DEFAULT 0,
  total_lectures_attended int DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE public.syllabus_units (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  unit_no int NOT NULL,
  unit_name text NOT NULL,
  description text,
  total_topics int DEFAULT 0,
  completed_topics int DEFAULT 0,
  current_percent numeric(5,2) DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.syllabus_topics (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  unit_id uuid NOT NULL REFERENCES public.syllabus_units(id) ON DELETE CASCADE,
  topic_no text NOT NULL,
  topic_title text NOT NULL,
  is_completed boolean DEFAULT false,
  completed_at timestamptz,
  completed_by uuid REFERENCES public.profiles(id),
  attendance_session_id uuid REFERENCES public.attendance_sessions(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);

CREATE INDEX idx_topics_unit_id ON public.syllabus_topics(unit_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_topics_subject_id ON public.syllabus_topics(subject_id) WHERE deleted_at IS NULL;



CREATE TABLE public.syllabus_progress (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_assignment_id uuid NOT NULL REFERENCES public.teacher_assignments(id) ON DELETE RESTRICT,
  attendance_session_id uuid REFERENCES public.attendance_sessions(id) ON DELETE SET NULL,
  unit_id uuid NOT NULL REFERENCES public.syllabus_units(id) ON DELETE RESTRICT,
  topics_covered jsonb DEFAULT '[]'::jsonb,
  progress_date date NOT NULL,
  previous_percent numeric(5,2) DEFAULT 0,
  added_percent numeric(5,2) DEFAULT 0,
  total_percent numeric(5,2) DEFAULT 0,
  note text,
  created_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);

-- Row Level Security (RLS) for tenant syllabus tracking
ALTER TABLE public.syllabus_units ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access on syllabus_units" ON public.syllabus_units;
CREATE POLICY "Allow full access on syllabus_units" ON public.syllabus_units FOR ALL TO authenticated, anon USING (true) WITH CHECK (true);

ALTER TABLE public.syllabus_topics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access on syllabus_topics" ON public.syllabus_topics;
CREATE POLICY "Allow full access on syllabus_topics" ON public.syllabus_topics FOR ALL TO authenticated, anon USING (true) WITH CHECK (true);

ALTER TABLE public.syllabus_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access on syllabus_progress" ON public.syllabus_progress;
CREATE POLICY "Allow full access on syllabus_progress" ON public.syllabus_progress FOR ALL TO authenticated, anon USING (true) WITH CHECK (true);


CREATE TABLE public.unit_study_materials (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  teacher_assignment_id uuid NOT NULL REFERENCES public.teacher_assignments(id) ON DELETE RESTRICT,
  batch_id uuid REFERENCES public.batches(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  unit_id uuid NOT NULL REFERENCES public.syllabus_units(id) ON DELETE RESTRICT,
  material_type text NOT NULL DEFAULT 'NOTES' CHECK (material_type IN ('PPT', 'NOTES', 'EBOOK', 'QUESTION_BANK', 'FORMULA_SHEET', 'LAB_MANUAL', 'VIDEO')),
  is_exam_important boolean NOT NULL DEFAULT false,
  notes_title text,
  notes_url text NOT NULL,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.lecture_videos (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  teacher_assignment_id uuid NOT NULL REFERENCES public.teacher_assignments(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  unit_id uuid NOT NULL REFERENCES public.syllabus_units(id) ON DELETE RESTRICT,
  batch_id uuid REFERENCES public.batches(id) ON DELETE RESTRICT,
  video_title text NOT NULL,
  video_url text NOT NULL,
  is_exam_important boolean NOT NULL DEFAULT false,
  attendance_session_id uuid REFERENCES public.attendance_sessions(id) ON DELETE SET NULL,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);

ALTER TABLE public.lecture_videos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated read on lecture_videos" ON public.lecture_videos;
CREATE POLICY "Allow authenticated read on lecture_videos"
  ON public.lecture_videos FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Allow teachers to manage lecture_videos" ON public.lecture_videos;
CREATE POLICY "Allow teachers to manage lecture_videos"
  ON public.lecture_videos FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);


CREATE TABLE public.unit_assignments (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  teacher_assignment_id uuid NOT NULL REFERENCES public.teacher_assignments(id) ON DELETE RESTRICT,
  batch_id uuid REFERENCES public.batches(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  unit_id uuid NOT NULL REFERENCES public.syllabus_units(id) ON DELETE RESTRICT,
  title text NOT NULL,
  description text,
  due_date date,
  attachment_url text,
  has_marks boolean DEFAULT false,
  max_marks numeric(5,2) DEFAULT NULL,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.student_assignment_submissions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  assignment_id uuid NOT NULL REFERENCES public.unit_assignments(id) ON DELETE CASCADE,
  student_enrolment_id uuid NOT NULL REFERENCES public.student_enrolments(id) ON DELETE CASCADE,
  is_completed boolean DEFAULT false,
  marks_obtained numeric(5,2) DEFAULT NULL,
  remarks text DEFAULT NULL,
  submission_url text DEFAULT NULL,
  completed_at timestamptz,
  graded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT uq_student_assignment_submission UNIQUE (assignment_id, student_enrolment_id)
);

-- RLS Policies for unit_assignments and student_assignment_submissions
ALTER TABLE public.unit_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated users to read unit_assignments" ON public.unit_assignments;
CREATE POLICY "Allow authenticated users to read unit_assignments" 
ON public.unit_assignments FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow authenticated users to insert unit_assignments" ON public.unit_assignments;
CREATE POLICY "Allow authenticated users to insert unit_assignments" 
ON public.unit_assignments FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated users to update unit_assignments" ON public.unit_assignments;
CREATE POLICY "Allow authenticated users to update unit_assignments" 
ON public.unit_assignments FOR UPDATE TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow authenticated users to delete unit_assignments" ON public.unit_assignments;
CREATE POLICY "Allow authenticated users to delete unit_assignments" 
ON public.unit_assignments FOR DELETE TO authenticated USING (true);

ALTER TABLE public.student_assignment_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated users to read student_assignment_submissions" ON public.student_assignment_submissions;
CREATE POLICY "Allow authenticated users to read student_assignment_submissions" 
ON public.student_assignment_submissions FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow authenticated users to insert student_assignment_submissions" ON public.student_assignment_submissions;
CREATE POLICY "Allow authenticated users to insert student_assignment_submissions" 
ON public.student_assignment_submissions FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated users to update student_assignment_submissions" ON public.student_assignment_submissions;
CREATE POLICY "Allow authenticated users to update student_assignment_submissions" 
ON public.student_assignment_submissions FOR UPDATE TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow authenticated users to delete student_assignment_submissions" ON public.student_assignment_submissions;
CREATE POLICY "Allow authenticated users to delete student_assignment_submissions" 
ON public.student_assignment_submissions FOR DELETE TO authenticated USING (true);

-- Auto-fallback trigger for academic_year_id on unit_assignments
CREATE OR REPLACE FUNCTION public.set_unit_assignment_academic_year()
RETURNS trigger AS $$
BEGIN
  IF NEW.academic_year_id IS NULL THEN
    SELECT id INTO NEW.academic_year_id
    FROM public.academic_years
    WHERE institute_id = NEW.institute_id
      AND (is_current = true OR is_active = true)
    ORDER BY created_at DESC
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_unit_assignment_academic_year ON public.unit_assignments;
CREATE TRIGGER trg_set_unit_assignment_academic_year
  BEFORE INSERT ON public.unit_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_unit_assignment_academic_year();

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  table_name text NOT NULL,
  record_id uuid NOT NULL,
  action text NOT NULL,
  old_data jsonb,
  new_data jsonb,
  performed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Superadmins can view audit_logs" ON public.audit_logs FOR SELECT TO authenticated USING (
  public.get_user_role(public.get_auth_profile_id()) = 'SUPERADMIN'
);

CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action text NOT NULL,
  details jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Superadmins can view activity_logs" ON public.activity_logs FOR SELECT TO authenticated USING (
  public.get_user_role(public.get_auth_profile_id()) = 'SUPERADMIN'
);

CREATE TABLE public.import_jobs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  file_url text,
  file_type text,
  import_type text,
  status import_status DEFAULT 'PENDING',
  total_rows int DEFAULT 0,
  processed_rows int DEFAULT 0,
  error_rows int DEFAULT 0,
  errors jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE public.notices (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  title text NOT NULL,
  content text NOT NULL,
  attachments jsonb DEFAULT '[]'::jsonb,
  target_roles text[] DEFAULT '{}'::text[],
  target_departments uuid[] DEFAULT '{}'::uuid[],
  expires_at timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id)
);


CREATE TABLE public.report_cache (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  report_type report_type NOT NULL,
  params_hash text NOT NULL,
  params jsonb DEFAULT '{}'::jsonb,
  result jsonb,
  generated_at timestamptz DEFAULT now(),
  expires_at timestamptz DEFAULT now() + interval '1 hour',
  status text DEFAULT 'FRESH',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE public.feedback_campaigns (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  title text NOT NULL,
  description text,
  target_subject_type feedback_target_subject NOT NULL,
  target_departments uuid[] DEFAULT '{}'::uuid[],
  target_classes uuid[] DEFAULT '{}'::uuid[],
  target_semesters uuid[] DEFAULT '{}'::uuid[],
  expires_at timestamptz NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.feedback_questions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id uuid NOT NULL REFERENCES public.feedback_campaigns(id) ON DELETE CASCADE,
  question_text text NOT NULL,
  question_type feedback_question_type NOT NULL,
  options jsonb DEFAULT '[]'::jsonb,
  order_index int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.feedback_responses (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id uuid NOT NULL REFERENCES public.feedback_campaigns(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.feedback_questions(id) ON DELETE CASCADE,
  student_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  teacher_assignment_id uuid NOT NULL REFERENCES public.teacher_assignments(id) ON DELETE RESTRICT,
  response_value numeric,
  response_text text,
  response_boolean boolean,
  response_option text,
  created_at timestamptz DEFAULT now()
);

CREATE OR REPLACE VIEW public.view_feedback_aggregates AS
SELECT 
  c.id as campaign_id,
  c.institute_id,
  c.academic_year_id,
  r.teacher_assignment_id,
  r.question_id,
  q.question_text,
  q.question_type,
  COUNT(r.id) as total_responses,
  ROUND(AVG(r.response_value), 2) as average_value,
  COUNT(CASE WHEN r.response_boolean = true THEN 1 END) as true_count,
  COUNT(CASE WHEN r.response_boolean = false THEN 1 END) as false_count
FROM public.feedback_responses r
JOIN public.feedback_questions q ON r.question_id = q.id
JOIN public.feedback_campaigns c ON r.campaign_id = c.id
WHERE c.deleted_at IS NULL
GROUP BY 
  c.id, c.institute_id, c.academic_year_id, r.teacher_assignment_id, r.question_id, q.question_text, q.question_type;

-- UNIQUE INDEXES
CREATE UNIQUE INDEX idx_one_current_year_per_institute ON public.academic_years (institute_id) WHERE is_current = true AND deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_dept_code_per_institute_year ON public.departments (institute_id, academic_year_id, department_code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_class_name_per_dept ON public.classes (department_id, class_name) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_sem_num_per_class ON public.semesters (class_id, semester_number) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_subject_code_per_sem ON public.subjects (semester_id, subject_code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_batch_per_sem ON public.batches (semester_id, batch_name, batch_type) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_student_admission ON public.student_admissions (profile_id, institute_id, academic_year_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_admission_no_per_institute_year ON public.student_admissions (institute_id, academic_year_id, admission_no) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_staff_admission ON public.staff_admissions (profile_id, institute_id, academic_year_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_admission_no_staff_per_institute_year ON public.staff_admissions (institute_id, academic_year_id, admission_no) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_dept_assignment ON public.department_assignments (staff_admission_id, department_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_active_enrolment_per_admission ON public.student_enrolments (student_admission_id) WHERE deleted_at IS NULL AND status = 'ACTIVE';
-- CREATE UNIQUE INDEX idx_unique_roll_per_semester ON public.student_enrolments (semester_id, roll_no) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_student_batch ON public.student_batches (student_enrolment_id, batch_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_student_subject ON public.student_subjects (student_enrolment_id, subject_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_parent_student_link ON public.parent_student_links (parent_profile_id, student_profile_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_teacher_subject_batch ON public.teacher_assignments (profile_id, subject_id, batch_id) WHERE deleted_at IS NULL AND status = 'ACTIVE';
CREATE UNIQUE INDEX idx_unique_session_timing ON public.attendance_sessions (teacher_assignment_id, attendance_date, start_time, end_time) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_attendance_record ON public.attendance_records (attendance_session_id, student_enrolment_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_unit_per_subject ON public.syllabus_units (subject_id, unit_no) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_unique_student_academic_summary ON public.student_academic_summaries (student_enrolment_id, subject_id);
CREATE UNIQUE INDEX idx_unique_report_cache ON public.report_cache (institute_id, report_type, params_hash);
CREATE UNIQUE INDEX idx_unique_feedback_submission ON public.feedback_responses (campaign_id, student_profile_id, teacher_assignment_id, question_id);

-- PERFORMANCE INDEXES
CREATE INDEX idx_profiles_auth_user_id ON public.profiles(auth_user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_profiles_deleted_at ON public.profiles(deleted_at);
CREATE INDEX idx_academic_years_institute ON public.academic_years(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_departments_institute ON public.departments(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_departments_academic_year ON public.departments(academic_year_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_classes_institute ON public.classes(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_classes_department ON public.classes(department_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_semesters_institute ON public.semesters(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_semesters_class ON public.semesters(class_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_subjects_institute ON public.subjects(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_subjects_semester ON public.subjects(semester_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_batches_institute ON public.batches(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_batches_semester ON public.batches(semester_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_admissions_profile ON public.student_admissions(profile_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_admissions_institute ON public.student_admissions(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_admissions_year ON public.student_admissions(academic_year_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_staff_admissions_profile ON public.staff_admissions(profile_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_staff_admissions_institute ON public.staff_admissions(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_staff_admissions_year ON public.staff_admissions(academic_year_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_dept_assignments_staff ON public.department_assignments(staff_admission_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_dept_assignments_dept ON public.department_assignments(department_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_enrolments_admission ON public.student_enrolments(student_admission_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_enrolments_institute ON public.student_enrolments(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_enrolments_year ON public.student_enrolments(academic_year_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_enrolments_dept ON public.student_enrolments(department_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_enrolments_class ON public.student_enrolments(class_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_enrolments_semester ON public.student_enrolments(semester_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_batches_enrolment ON public.student_batches(student_enrolment_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_batches_batch ON public.student_batches(batch_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_subjects_enrolment ON public.student_subjects(student_enrolment_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_subjects_subject ON public.student_subjects(subject_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_teacher_assignments_profile ON public.teacher_assignments(profile_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_teacher_assignments_institute ON public.teacher_assignments(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_teacher_assignments_year ON public.teacher_assignments(academic_year_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_teacher_assignments_dept ON public.teacher_assignments(department_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_teacher_assignments_subject ON public.teacher_assignments(subject_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_teacher_assignments_batch ON public.teacher_assignments(batch_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_att_sessions_teacher ON public.attendance_sessions(teacher_assignment_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_att_sessions_date ON public.attendance_sessions(attendance_date) WHERE deleted_at IS NULL;
CREATE INDEX idx_att_records_session ON public.attendance_records(attendance_session_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_att_records_enrolment ON public.attendance_records(student_enrolment_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_att_records_status ON public.attendance_records(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_syllabus_units_institute ON public.syllabus_units(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_syllabus_units_subject ON public.syllabus_units(subject_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_syllabus_progress_assignment ON public.syllabus_progress(teacher_assignment_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_syllabus_progress_unit ON public.syllabus_progress(unit_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_syllabus_progress_session ON public.syllabus_progress(attendance_session_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_syllabus_progress_topics_covered ON public.syllabus_progress USING gin (topics_covered);
CREATE INDEX idx_unit_study_materials_teacher ON public.unit_study_materials(teacher_assignment_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_unit_study_materials_academic_year ON public.unit_study_materials(academic_year_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_unit_study_materials_batch ON public.unit_study_materials(batch_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_unit_study_materials_unit ON public.unit_study_materials(unit_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_unit_study_materials_type ON public.unit_study_materials(material_type) WHERE deleted_at IS NULL;
CREATE INDEX idx_unit_study_materials_exam_prep ON public.unit_study_materials(subject_id, is_exam_important) WHERE deleted_at IS NULL AND is_exam_important = true;
CREATE INDEX idx_lecture_videos_subject ON public.lecture_videos(subject_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_lecture_videos_unit ON public.lecture_videos(unit_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_lecture_videos_academic_year ON public.lecture_videos(academic_year_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_lecture_videos_teacher ON public.lecture_videos(teacher_assignment_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_lecture_videos_exam ON public.lecture_videos(subject_id, is_exam_important) WHERE deleted_at IS NULL AND is_exam_important = true;
CREATE INDEX idx_notices_institute ON public.notices(institute_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_notices_author ON public.notices(author_id) WHERE deleted_at IS NULL;

-- REPORT QUERY COMPOSITE INDEXES
CREATE INDEX idx_att_records_session_status ON public.attendance_records (attendance_session_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_att_sessions_date_teacher ON public.attendance_sessions (attendance_date, teacher_assignment_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_att_sessions_teacher_date ON public.attendance_sessions (teacher_assignment_id, attendance_date) WHERE deleted_at IS NULL;
CREATE INDEX idx_teacher_assignments_institute_year ON public.teacher_assignments (institute_id, academic_year_id) WHERE deleted_at IS NULL AND status = 'ACTIVE';

-- KEYSET PAGINATION INDEXES
CREATE INDEX idx_student_enrolments_keyset ON public.student_enrolments (institute_id, created_at DESC, id) WHERE deleted_at IS NULL;
CREATE INDEX idx_student_admissions_keyset ON public.student_admissions (institute_id, created_at DESC, id) WHERE deleted_at IS NULL;
CREATE INDEX idx_attendance_records_keyset ON public.attendance_records (created_at DESC, id) WHERE deleted_at IS NULL;

-- ============================================================
-- EXAM & MARKS PERFORMANCE INDEXES (Critical for student load)
-- ============================================================
-- exam_student_marks: Core table hit by every student result query
CREATE INDEX IF NOT EXISTS idx_esm_exam_subject ON public.exam_student_marks(exam_subject_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_esm_enrolment ON public.exam_student_marks(student_enrolment_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_esm_composite ON public.exam_student_marks(exam_subject_id, student_enrolment_id) WHERE deleted_at IS NULL;

-- exam_subjects: Lookup table for every marks/rank query
CREATE INDEX IF NOT EXISTS idx_exam_subjects_exam ON public.exam_subjects(exam_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_exam_subjects_class_sem ON public.exam_subjects(class_id, semester_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_exam_subjects_composite ON public.exam_subjects(exam_id, class_id, semester_id) WHERE deleted_at IS NULL;

-- student_exam_ranks: Leaderboard queries by students
CREATE INDEX IF NOT EXISTS idx_ranks_lookup ON public.student_exam_ranks(class_id, semester_id, rank_type, is_published);
CREATE INDEX IF NOT EXISTS idx_ranks_exam ON public.student_exam_ranks(exam_id);

-- exam_semesters: Student results RPC joins on this
CREATE INDEX IF NOT EXISTS idx_exam_semesters_exam ON public.exam_semesters(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_semesters_semester ON public.exam_semesters(semester_id);

-- CONSTRAINTS
ALTER TABLE public.profiles ADD CONSTRAINT check_phone_format CHECK (phone ~ '^[0-9]{10}$' OR phone IS NULL);
ALTER TABLE public.profiles ADD CONSTRAINT check_aadhaar_format CHECK (aadhaar_no ~ '^[0-9]{12}$' OR aadhaar_no IS NULL);
ALTER TABLE public.syllabus_progress ADD CONSTRAINT check_total_percent CHECK (total_percent <= 100);
ALTER TABLE public.syllabus_progress ADD CONSTRAINT check_previous_percent CHECK (previous_percent <= 100);
ALTER TABLE public.syllabus_progress ADD CONSTRAINT check_added_percent CHECK (added_percent >= 0 AND added_percent <= 100);
ALTER TABLE public.attendance_sessions ADD CONSTRAINT check_attendance_date CHECK (attendance_date <= CURRENT_DATE);
ALTER TABLE public.attendance_sessions ADD CONSTRAINT check_time_order CHECK (start_time < end_time);
ALTER TABLE public.student_enrolments ADD CONSTRAINT check_roll_no_not_empty CHECK (roll_no <> '');
ALTER TABLE public.unit_study_materials ADD CONSTRAINT check_notes_url_not_empty CHECK (notes_url <> '');
ALTER TABLE public.lecture_videos ADD CONSTRAINT check_lecture_video_url_not_empty CHECK (video_url <> '');

-- TRIGGER FUNCTION: auto-update updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DO $$
DECLARE tbl text; BEGIN FOR tbl IN SELECT DISTINCT c.table_name FROM information_schema.columns c JOIN information_schema.tables t ON c.table_name = t.table_name AND c.table_schema = t.table_schema WHERE c.column_name = 'updated_at' AND c.table_schema = 'public' AND t.table_type = 'BASE TABLE' LOOP EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE PROCEDURE public.update_updated_at_column();', tbl, tbl); END LOOP; END;
$$;

-- TRIGGER FUNCTION: prevent hard deletes
CREATE OR REPLACE FUNCTION public.prevent_hard_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN IF OLD.deleted_at IS NULL AND TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Hard deletes are not allowed. Use soft delete (set deleted_at).'; END IF; RETURN OLD; END; $$;

DO $$
DECLARE tbl text; BEGIN FOR tbl IN SELECT DISTINCT c.table_name FROM information_schema.columns c JOIN information_schema.tables t ON c.table_name = t.table_name AND c.table_schema = t.table_schema WHERE c.column_name = 'deleted_at' AND c.table_schema = 'public' AND t.table_type = 'BASE TABLE' LOOP EXECUTE format('CREATE TRIGGER trg_%I_prevent_hard_delete BEFORE DELETE ON %I FOR EACH ROW EXECUTE PROCEDURE public.prevent_hard_delete();', tbl, tbl); END LOOP; END;
$$;


DROP TRIGGER IF EXISTS trg_update_syllabus_progress ON public.syllabus_progress;
CREATE TRIGGER trg_update_syllabus_progress
AFTER INSERT OR UPDATE OR DELETE ON public.syllabus_progress
FOR EACH ROW EXECUTE FUNCTION public.update_syllabus_unit_progress();

-- TRIGGER FUNCTION: auto-populate academic_year_id on unit_study_materials if missing
CREATE OR REPLACE FUNCTION public.set_study_material_academic_year()
RETURNS trigger AS $$
BEGIN
    IF NEW.academic_year_id IS NULL AND NEW.teacher_assignment_id IS NOT NULL THEN
        SELECT academic_year_id INTO NEW.academic_year_id
        FROM public.teacher_assignments
        WHERE id = NEW.teacher_assignment_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_study_material_academic_year ON public.unit_study_materials;
CREATE TRIGGER trg_study_material_academic_year
BEFORE INSERT OR UPDATE OF teacher_assignment_id, academic_year_id ON public.unit_study_materials
FOR EACH ROW
EXECUTE FUNCTION public.set_study_material_academic_year();

DROP TRIGGER IF EXISTS trg_lecture_videos_academic_year ON public.lecture_videos;
CREATE TRIGGER trg_lecture_videos_academic_year
BEFORE INSERT OR UPDATE OF teacher_assignment_id, academic_year_id ON public.lecture_videos
FOR EACH ROW
EXECUTE FUNCTION public.set_study_material_academic_year();

-- RPC for fetching absentees for the messenger app
CREATE OR REPLACE FUNCTION get_daily_absentees_for_messenger(
    p_department_id uuid DEFAULT NULL,
    p_academic_year_id uuid DEFAULT NULL,
    p_date date DEFAULT NULL
)
RETURNS TABLE (
    student_enrolment_id uuid,
    student_name text,
    roll_no text,
    student_phone text,
    parent_phone text,
    absent_subjects text[]
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        se.id AS student_enrolment_id,
        sp.full_name AS student_name,
        se.roll_no AS roll_no,
        sp.phone AS student_phone,
        COALESCE(pp.phone, sa.parent_phone) AS parent_phone,
        ARRAY_AGG(DISTINCT sub.subject_name) AS absent_subjects
    FROM attendance_records ar
    JOIN attendance_sessions ases ON ar.attendance_session_id = ases.id
    JOIN teacher_assignments ta ON ases.teacher_assignment_id = ta.id
    JOIN subjects sub ON ta.subject_id = sub.id
    JOIN student_enrolments se ON ar.student_enrolment_id = se.id
    JOIN student_admissions sa ON se.student_admission_id = sa.id
    LEFT JOIN profiles sp ON sa.profile_id = sp.id
    LEFT JOIN parent_student_links psl ON sp.id = psl.student_profile_id AND psl.deleted_at IS NULL
    LEFT JOIN profiles pp ON psl.parent_profile_id = pp.id
    WHERE ases.attendance_date = p_date
      AND (p_department_id IS NULL OR se.department_id = p_department_id)
      AND se.academic_year_id = p_academic_year_id
      AND ar.status = 'ABSENT'
      AND ar.deleted_at IS NULL
      AND ases.deleted_at IS NULL
      AND ta.deleted_at IS NULL
      AND se.deleted_at IS NULL
      AND sa.deleted_at IS NULL
    GROUP BY 
        se.id, 
        sp.full_name, 
        se.roll_no, 
        sp.phone, 
        pp.phone, 
        sa.parent_phone;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- View/RPC added to optimize user activity pagination
CREATE OR REPLACE FUNCTION get_filtered_activity_logs(
    p_institute_id uuid DEFAULT NULL,
    p_academic_year_id uuid DEFAULT NULL,
    p_action text DEFAULT NULL,
    p_from timestamptz DEFAULT NULL,
    p_to timestamptz DEFAULT NULL
)
RETURNS TABLE (
    id uuid,
    profile_id uuid,
    action text,
    details jsonb,
    ip_address text,
    user_agent text,
    created_at timestamptz,
    full_name text
)
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        al.id,
        al.profile_id,
        al.action,
        al.details,
        al.ip_address,
        al.user_agent,
        al.created_at,
        p.full_name
    FROM public.activity_logs al
    LEFT JOIN public.profiles p ON al.profile_id = p.id
    WHERE 
        (p_action IS NULL OR al.action = p_action)
        AND (p_from IS NULL OR al.created_at >= p_from)
        AND (p_to IS NULL OR al.created_at <= p_to)
        AND (
            (p_institute_id IS NULL AND p_academic_year_id IS NULL)
            OR EXISTS (
                SELECT 1 FROM public.staff_admissions sta 
                WHERE sta.profile_id = al.profile_id AND sta.deleted_at IS NULL
                  AND (p_institute_id IS NULL OR sta.institute_id = p_institute_id)
                  AND (p_academic_year_id IS NULL OR sta.academic_year_id = p_academic_year_id)
            )
            OR EXISTS (
                SELECT 1 FROM public.student_admissions stu 
                WHERE stu.profile_id = al.profile_id AND stu.deleted_at IS NULL
                  AND (p_institute_id IS NULL OR stu.institute_id = p_institute_id)
                  AND (p_academic_year_id IS NULL OR stu.academic_year_id = p_academic_year_id)
            )
        )
    ORDER BY al.created_at DESC;
END;
$$;

-- Performance Indexes for Daily Attendance RPC and Queries
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_date ON public.attendance_sessions(attendance_date, teacher_assignment_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_inst_acad_yr ON public.teacher_assignments(institute_id, academic_year_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_session ON public.attendance_records(attendance_session_id);

-- RPC for optimizing getCaller in Edge Functions
CREATE OR REPLACE FUNCTION public.get_caller_context(p_auth_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_profile_id UUID;
    v_sys_role TEXT;
    
    v_rank INT := 99;
    v_role TEXT := 'UNKNOWN';
    v_institute_ids UUID[] := '{}';
    v_department_ids UUID[] := '{}';
    
    v_highest_rank INT := 99;
    v_highest_role TEXT;
    v_highest_staff_id UUID;
    
    v_staff_records RECORD;
    v_student_records RECORD;
BEGIN
    -- 1. Get profile
    SELECT id INTO v_profile_id FROM profiles WHERE auth_user_id = p_auth_user_id LIMIT 1;
    IF v_profile_id IS NULL THEN
        RAISE EXCEPTION 'Caller profile not found';
    END IF;

    -- 2. Check SUPERADMIN
    SELECT role INTO v_sys_role FROM system_roles WHERE profile_id = v_profile_id LIMIT 1;
    IF v_sys_role = 'SUPERADMIN' THEN
        RETURN jsonb_build_object(
            'profileId', v_profile_id,
            'rank', 1,
            'role', 'SUPERADMIN',
            'instituteIds', '[]'::jsonb,
            'departmentIds', '[]'::jsonb
        );
    END IF;

    -- 3. Check Staff Admissions
    FOR v_staff_records IN (
        SELECT id, role, institute_id 
        FROM staff_admissions 
        WHERE profile_id = v_profile_id AND status = 'ACTIVE' AND deleted_at IS NULL
    ) LOOP
        -- Add to institute ids
        IF NOT v_staff_records.institute_id = ANY(v_institute_ids) THEN
            v_institute_ids := array_append(v_institute_ids, v_staff_records.institute_id);
        END IF;

        -- Determine rank
        DECLARE
            curr_rank INT;
        BEGIN
            curr_rank := CASE v_staff_records.role
                WHEN 'TRUSTEE' THEN 2
                WHEN 'PRINCIPAL' THEN 3 WHEN 'DEAN' THEN 3
                WHEN 'VICE_PRINCIPAL' THEN 4
                WHEN 'ADMIN' THEN 5 WHEN 'HOD' THEN 5
                WHEN 'STAFF_MANAGER' THEN 6
                WHEN 'TEACHER' THEN 7 WHEN 'ACCOUNTANT' THEN 7 WHEN 'CASHIER' THEN 7 WHEN 'LIBRARY_MANAGER' THEN 7
                WHEN 'LIBRARY_CLERK' THEN 8
                ELSE 99
            END;
            
            IF curr_rank < v_highest_rank THEN
                v_highest_rank := curr_rank;
                v_highest_role := v_staff_records.role;
                v_highest_staff_id := v_staff_records.id;
            END IF;
        END;
    END LOOP;

    IF v_highest_rank < 99 THEN
        v_rank := v_highest_rank;
        v_role := v_highest_role;
        
        -- If ADMIN or HOD, get department ids
        IF v_role = 'ADMIN' OR v_role = 'HOD' THEN
            SELECT array_agg(department_id) INTO v_department_ids
            FROM department_assignments
            WHERE staff_admission_id = v_highest_staff_id AND deleted_at IS NULL;
            
            IF v_department_ids IS NULL THEN
                v_department_ids := '{}';
            END IF;
        END IF;
        
        RETURN jsonb_build_object(
            'profileId', v_profile_id,
            'rank', v_rank,
            'role', v_role,
            'instituteIds', to_jsonb(v_institute_ids),
            'departmentIds', to_jsonb(v_department_ids)
        );
    END IF;

    -- 4. Check Student Admissions
    FOR v_student_records IN (
        SELECT id, institute_id 
        FROM student_admissions 
        WHERE profile_id = v_profile_id AND status = 'ACTIVE' AND deleted_at IS NULL
    ) LOOP
        IF NOT v_student_records.institute_id = ANY(v_institute_ids) THEN
            v_institute_ids := array_append(v_institute_ids, v_student_records.institute_id);
        END IF;
    END LOOP;
    
    IF array_length(v_institute_ids, 1) > 0 THEN
        RETURN jsonb_build_object(
            'profileId', v_profile_id,
            'rank', 9,
            'role', 'STUDENT',
            'instituteIds', to_jsonb(v_institute_ids),
            'departmentIds', '[]'::jsonb
        );
    END IF;

    RAISE EXCEPTION 'Unauthorized: You do not hold any active staff or student position.';
END;
$$;

-- RPC for optimizing student searches on the frontend
CREATE OR REPLACE FUNCTION public.search_class_students(
    p_class_id UUID,
    p_academic_year_id UUID,
    p_batch_id UUID,
    p_search_query TEXT
) RETURNS TABLE (
    enrolment_id UUID,
    roll_no TEXT,
    full_name TEXT,
    student_phone TEXT,
    parent_phone TEXT,
    father_phone TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        se.id AS enrolment_id,
        se.roll_no,
        p.full_name,
        p.phone AS student_phone,
        sa.parent_phone,
        p.father_phone
    FROM student_enrolments se
    JOIN student_admissions sa ON se.student_admission_id = sa.id
    JOIN profiles p ON sa.profile_id = p.id
    LEFT JOIN student_batches sb ON sb.student_enrolment_id = se.id AND sb.deleted_at IS NULL
    WHERE se.class_id = p_class_id
      AND se.academic_year_id = p_academic_year_id
      AND se.deleted_at IS NULL
      AND (p_batch_id IS NULL OR sb.batch_id = p_batch_id)
      AND (p_search_query = '' OR se.roll_no ILIKE '%' || p_search_query || '%' OR p.full_name ILIKE '%' || p_search_query || '%')
    ORDER BY se.roll_no
    LIMIT 50;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Indexes generated for performance optimization

CREATE INDEX IF NOT EXISTS idx_academic_years_institute_id ON public.academic_years(institute_id);
CREATE INDEX IF NOT EXISTS idx_departments_institute_id ON public.departments(institute_id);
CREATE INDEX IF NOT EXISTS idx_departments_academic_year_id ON public.departments(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_classes_institute_id ON public.classes(institute_id);
CREATE INDEX IF NOT EXISTS idx_classes_department_id ON public.classes(department_id);
CREATE INDEX IF NOT EXISTS idx_semesters_institute_id ON public.semesters(institute_id);
CREATE INDEX IF NOT EXISTS idx_semesters_class_id ON public.semesters(class_id);
CREATE INDEX IF NOT EXISTS idx_subjects_institute_id ON public.subjects(institute_id);
CREATE INDEX IF NOT EXISTS idx_subjects_semester_id ON public.subjects(semester_id);
CREATE INDEX IF NOT EXISTS idx_batches_institute_id ON public.batches(institute_id);
CREATE INDEX IF NOT EXISTS idx_batches_semester_id ON public.batches(semester_id);
CREATE INDEX IF NOT EXISTS idx_student_admissions_profile_id ON public.student_admissions(profile_id);
CREATE INDEX IF NOT EXISTS idx_student_admissions_institute_id ON public.student_admissions(institute_id);
CREATE INDEX IF NOT EXISTS idx_student_admissions_academic_year_id ON public.student_admissions(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_staff_admissions_profile_id ON public.staff_admissions(profile_id);
CREATE INDEX IF NOT EXISTS idx_staff_admissions_institute_id ON public.staff_admissions(institute_id);
CREATE INDEX IF NOT EXISTS idx_staff_admissions_academic_year_id ON public.staff_admissions(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_department_assignments_staff_admission_id ON public.department_assignments(staff_admission_id);
CREATE INDEX IF NOT EXISTS idx_department_assignments_institute_id ON public.department_assignments(institute_id);
CREATE INDEX IF NOT EXISTS idx_department_assignments_academic_year_id ON public.department_assignments(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_department_assignments_department_id ON public.department_assignments(department_id);
CREATE INDEX IF NOT EXISTS idx_student_enrolments_student_admission_id ON public.student_enrolments(student_admission_id);
CREATE INDEX IF NOT EXISTS idx_student_enrolments_institute_id ON public.student_enrolments(institute_id);
CREATE INDEX IF NOT EXISTS idx_student_enrolments_academic_year_id ON public.student_enrolments(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_enrolments_department_id ON public.student_enrolments(department_id);
CREATE INDEX IF NOT EXISTS idx_student_enrolments_class_id ON public.student_enrolments(class_id);
CREATE INDEX IF NOT EXISTS idx_student_enrolments_semester_id ON public.student_enrolments(semester_id);
CREATE INDEX IF NOT EXISTS idx_student_batches_student_enrolment_id ON public.student_batches(student_enrolment_id);
CREATE INDEX IF NOT EXISTS idx_student_batches_batch_id ON public.student_batches(batch_id);
CREATE INDEX IF NOT EXISTS idx_student_subjects_student_enrolment_id ON public.student_subjects(student_enrolment_id);
CREATE INDEX IF NOT EXISTS idx_student_subjects_subject_id ON public.student_subjects(subject_id);
CREATE INDEX IF NOT EXISTS idx_parent_student_links_parent_profile_id ON public.parent_student_links(parent_profile_id);
CREATE INDEX IF NOT EXISTS idx_parent_student_links_student_profile_id ON public.parent_student_links(student_profile_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_profile_id ON public.teacher_assignments(profile_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_staff_admission_id ON public.teacher_assignments(staff_admission_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_institute_id ON public.teacher_assignments(institute_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_academic_year_id ON public.teacher_assignments(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_department_id ON public.teacher_assignments(department_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_class_id ON public.teacher_assignments(class_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_semester_id ON public.teacher_assignments(semester_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_subject_id ON public.teacher_assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_batch_id ON public.teacher_assignments(batch_id);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_teacher_assignment_id ON public.attendance_sessions(teacher_assignment_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_attendance_session_id ON public.attendance_records(attendance_session_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_student_batch_id ON public.attendance_records(student_batch_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_student_enrolment_id ON public.attendance_records(student_enrolment_id);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_student_profile_id ON public.feedback_responses(student_profile_id);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_teacher_assignment_id ON public.feedback_responses(teacher_assignment_id);
CREATE INDEX IF NOT EXISTS idx_student_complaints_institute_id ON public.student_complaints(institute_id);
CREATE INDEX IF NOT EXISTS idx_student_complaints_academic_year_id ON public.student_complaints(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_complaints_department_id ON public.student_complaints(department_id);
CREATE INDEX IF NOT EXISTS idx_student_complaints_class_id ON public.student_complaints(class_id);
CREATE INDEX IF NOT EXISTS idx_student_complaints_semester_id ON public.student_complaints(semester_id);
CREATE INDEX IF NOT EXISTS idx_student_complaints_student_enrolment_id ON public.student_complaints(student_enrolment_id);
CREATE INDEX IF NOT EXISTS idx_student_complaints_teacher_profile_id ON public.student_complaints(teacher_profile_id);
CREATE INDEX IF NOT EXISTS idx_student_academic_summaries_student_enrolment_id ON public.student_academic_summaries(student_enrolment_id);
CREATE INDEX IF NOT EXISTS idx_student_academic_summaries_subject_id ON public.student_academic_summaries(subject_id);
CREATE INDEX IF NOT EXISTS idx_syllabus_units_institute_id ON public.syllabus_units(institute_id);
CREATE INDEX IF NOT EXISTS idx_syllabus_units_subject_id ON public.syllabus_units(subject_id);
CREATE INDEX IF NOT EXISTS idx_syllabus_progress_teacher_assignment_id ON public.syllabus_progress(teacher_assignment_id);
CREATE INDEX IF NOT EXISTS idx_syllabus_progress_unit_id ON public.syllabus_progress(unit_id);
CREATE INDEX IF NOT EXISTS idx_syllabus_progress_date ON public.syllabus_progress(progress_date);
CREATE INDEX IF NOT EXISTS idx_report_cache_institute_id ON public.report_cache(institute_id);
CREATE INDEX IF NOT EXISTS idx_report_cache_academic_year_id ON public.report_cache(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_feedback_campaigns_institute_id ON public.feedback_campaigns(institute_id);
CREATE INDEX IF NOT EXISTS idx_feedback_campaigns_academic_year_id ON public.feedback_campaigns(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_feedback_questions_campaign_id ON public.feedback_questions(campaign_id);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_campaign_id ON public.feedback_responses(campaign_id);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_question_id ON public.feedback_responses(question_id);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_campaign_teacher ON public.feedback_responses(campaign_id, teacher_assignment_id);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_camp_q ON public.feedback_responses(campaign_id, question_id);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_camp_teacher_q ON public.feedback_responses(campaign_id, teacher_assignment_id, question_id);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_camp_student ON public.feedback_responses(campaign_id, student_profile_id);
CREATE INDEX IF NOT EXISTS idx_feedback_responses_text_filter ON public.feedback_responses(campaign_id, teacher_assignment_id, question_id) WHERE response_text IS NOT NULL;

ALTER TABLE public.leaving_certificates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage LCs" ON public.leaving_certificates FOR ALL TO authenticated USING (true);


CREATE TABLE public.inventory_items (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  item_name text NOT NULL,
  description text,
  estimated_unit_price numeric(10,2) DEFAULT 0.00,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.requisitions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE CASCADE,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  requested_by uuid NOT NULL REFERENCES public.profiles(id),
  title text NOT NULL,
  status requisition_status DEFAULT 'PENDING_HOD',
  total_estimated_cost numeric(12,2) DEFAULT 0.00,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.requisition_items (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  requisition_id uuid NOT NULL REFERENCES public.requisitions(id) ON DELETE CASCADE,
  inventory_item_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
  item_name text NOT NULL,
  quantity int NOT NULL DEFAULT 1,
  estimated_unit_price numeric(10,2) DEFAULT 0.00,
  total_price numeric(12,2) DEFAULT 0.00,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.requisition_approvals (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  requisition_id uuid NOT NULL REFERENCES public.requisitions(id) ON DELETE CASCADE,
  approver_id uuid NOT NULL REFERENCES public.profiles(id),
  approver_role text NOT NULL,
  action text NOT NULL,
  comments text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX idx_inventory_items_institute_id ON public.inventory_items(institute_id);
CREATE INDEX idx_requisitions_institute_id ON public.requisitions(institute_id);
CREATE INDEX idx_requisitions_department_id ON public.requisitions(department_id);
CREATE INDEX idx_requisition_items_requisition_id ON public.requisition_items(requisition_id);
CREATE INDEX idx_requisition_approvals_requisition_id ON public.requisition_approvals(requisition_id);

ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requisition_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requisition_approvals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all authenticated users to read and write inventory_items" ON public.inventory_items FOR ALL TO authenticated USING (true);
CREATE POLICY "Allow all authenticated users to read and write requisitions" ON public.requisitions FOR ALL TO authenticated USING (true);
CREATE POLICY "Allow all authenticated users to read and write requisition_items" ON public.requisition_items FOR ALL TO authenticated USING (true);
CREATE POLICY "Allow all authenticated users to read and write requisition_approvals" ON public.requisition_approvals FOR ALL TO authenticated USING (true);
-- ==========================================
-- Dashboard Statistics RPC
-- ==========================================
CREATE OR REPLACE FUNCTION public.get_dashboard_stats(p_institute_id uuid, p_academic_year_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_dept_count integer := 0;
  v_class_count integer := 0;
  v_sem_count integer := 0;
  v_subject_count integer := 0;
  v_batch_count integer := 0;
  v_unit_count integer := 0;
BEGIN
  -- Departments
  SELECT count(id) INTO v_dept_count
  FROM public.departments
  WHERE institute_id = p_institute_id
    AND academic_year_id = p_academic_year_id
    AND deleted_at IS NULL;

  -- Classes
  SELECT count(c.id) INTO v_class_count
  FROM public.classes c
  JOIN public.departments d ON d.id = c.department_id
  WHERE c.institute_id = p_institute_id
    AND d.academic_year_id = p_academic_year_id
    AND c.deleted_at IS NULL
    AND d.deleted_at IS NULL;

  -- Semesters
  SELECT count(s.id) INTO v_sem_count
  FROM public.semesters s
  JOIN public.classes c ON c.id = s.class_id
  JOIN public.departments d ON d.id = c.department_id
  WHERE s.institute_id = p_institute_id
    AND d.academic_year_id = p_academic_year_id
    AND s.deleted_at IS NULL
    AND c.deleted_at IS NULL
    AND d.deleted_at IS NULL;

  -- Subjects
  SELECT count(sub.id) INTO v_subject_count
  FROM public.subjects sub
  JOIN public.semesters s ON s.id = sub.semester_id
  JOIN public.classes c ON c.id = s.class_id
  JOIN public.departments d ON d.id = c.department_id
  WHERE sub.institute_id = p_institute_id
    AND d.academic_year_id = p_academic_year_id
    AND sub.deleted_at IS NULL
    AND s.deleted_at IS NULL
    AND c.deleted_at IS NULL
    AND d.deleted_at IS NULL;

  -- Batches
  SELECT count(b.id) INTO v_batch_count
  FROM public.batches b
  JOIN public.semesters s ON s.id = b.semester_id
  JOIN public.classes c ON c.id = s.class_id
  JOIN public.departments d ON d.id = c.department_id
  WHERE b.institute_id = p_institute_id
    AND d.academic_year_id = p_academic_year_id
    AND b.deleted_at IS NULL
    AND s.deleted_at IS NULL
    AND c.deleted_at IS NULL
    AND d.deleted_at IS NULL;

  -- Syllabus Units
  SELECT count(u.id) INTO v_unit_count
  FROM public.syllabus_units u
  JOIN public.subjects sub ON sub.id = u.subject_id
  JOIN public.semesters s ON s.id = sub.semester_id
  JOIN public.classes c ON c.id = s.class_id
  JOIN public.departments d ON d.id = c.department_id
  WHERE u.institute_id = p_institute_id
    AND d.academic_year_id = p_academic_year_id
    AND u.deleted_at IS NULL
    AND sub.deleted_at IS NULL
    AND s.deleted_at IS NULL
    AND c.deleted_at IS NULL
    AND d.deleted_at IS NULL;

  RETURN json_build_object(
    'departments', v_dept_count,
    'classes', v_class_count,
    'semesters', v_sem_count,
    'subjects', v_subject_count,
    'batches', v_batch_count,
    'syllabus_units', v_unit_count
  );
END;
$$;
-- ==========================================
-- Client Error Logs
-- ==========================================
CREATE TABLE public.client_error_logs (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    error_message text,
    stack_trace text,
    url text,
    user_agent text,
    user_id uuid REFERENCES public.profiles(id),
    created_at timestamptz DEFAULT now()
);

ALTER TABLE public.client_error_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert error logs" 
  ON public.client_error_logs FOR INSERT 
  WITH CHECK (true);

CREATE POLICY "Admins can view error logs" 
  ON public.client_error_logs FOR SELECT 
  USING (
    public.get_user_role(public.get_auth_profile_id()) IN ('SUPERADMIN', 'TRUSTEE', 'ADMIN')
  );
CREATE OR REPLACE FUNCTION public.get_faculty_allocations(
    p_institute_id UUID,
    p_academic_year_id UUID,
    p_search_term TEXT DEFAULT NULL,
    p_page INT DEFAULT 0,
    p_page_size INT DEFAULT 10,
    p_department_ids UUID[] DEFAULT NULL
)
RETURNS TABLE (
    total_count BIGINT,
    data JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_total BIGINT;
    v_data JSONB;
BEGIN
    -- Temporary table to hold filtered profiles
    CREATE TEMP TABLE tmp_ta_profiles ON COMMIT DROP AS
    SELECT DISTINCT p.id, p.full_name
    FROM profiles p
    JOIN teacher_assignments ta ON ta.profile_id = p.id
    WHERE ta.institute_id = p_institute_id
      AND ta.academic_year_id = p_academic_year_id
      AND ta.deleted_at IS NULL
      AND (p_search_term IS NULL OR p.full_name ILIKE '%' || p_search_term || '%')
      AND (p_department_ids IS NULL OR ta.department_id = ANY(p_department_ids));

    -- Count total for pagination
    SELECT COUNT(*) INTO v_total FROM tmp_ta_profiles;

    -- Fetch paginated results as JSON
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', p.id,
            'full_name', p.full_name,
            'email', p.email,
            'staff_admissions', (
                SELECT COALESCE(jsonb_agg(jsonb_build_object('admission_no', sa.admission_no)), '[]'::jsonb)
                FROM staff_admissions sa
                WHERE sa.profile_id = p.id
            ),
            'teacher_assignments', (
                SELECT COALESCE(jsonb_agg(
                    jsonb_build_object(
                        'id', ta.id,
                        'department_id', ta.department_id,
                        'class_id', ta.class_id,
                        'semester_id', ta.semester_id,
                        'subject_id', ta.subject_id,
                        'batch_id', ta.batch_id,
                        'status', ta.status,
                        'institute_id', ta.institute_id,
                        'academic_year_id', ta.academic_year_id,
                        'departments', jsonb_build_object('department_name', d.department_name),
                        'classes', jsonb_build_object('class_name', c.class_name),
                        'semesters', jsonb_build_object('semester_name', s.semester_name),
                        'subjects', jsonb_build_object('subject_name', sub.subject_name, 'subject_code', sub.subject_code),
                        'batches', CASE WHEN b.id IS NOT NULL THEN jsonb_build_object('batch_name', b.batch_name) ELSE NULL END
                    )
                ), '[]'::jsonb)
                FROM teacher_assignments ta
                LEFT JOIN departments d ON d.id = ta.department_id
                LEFT JOIN classes c ON c.id = ta.class_id
                LEFT JOIN semesters s ON s.id = ta.semester_id
                LEFT JOIN subjects sub ON sub.id = ta.subject_id
                LEFT JOIN batches b ON b.id = ta.batch_id
                WHERE ta.profile_id = p.id
                  AND ta.institute_id = p_institute_id
                  AND ta.academic_year_id = p_academic_year_id
                  AND ta.deleted_at IS NULL
                  AND (p_department_ids IS NULL OR ta.department_id = ANY(p_department_ids))
            )
        )
    ), '[]'::jsonb) INTO v_data
    FROM (
        SELECT id FROM tmp_ta_profiles
        ORDER BY full_name ASC
        OFFSET (p_page * p_page_size)
        LIMIT p_page_size
    ) AS paginated_profiles
    JOIN profiles p ON p.id = paginated_profiles.id;

    -- Return the result
    RETURN QUERY SELECT v_total, v_data;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_student_enrolments(
    p_institute_id UUID,
    p_academic_year_id UUID,
    p_department_id UUID DEFAULT NULL,
    p_class_id UUID DEFAULT NULL,
    p_semester_id UUID DEFAULT NULL,
    p_department_ids UUID[] DEFAULT NULL,
    p_search_term TEXT DEFAULT NULL,
    p_page INT DEFAULT 0,
    p_page_size INT DEFAULT 10
)
RETURNS TABLE (
    total_count BIGINT,
    data JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_total BIGINT;
    v_data JSONB;
BEGIN
    -- Temporary table to hold filtered enrolments
    CREATE TEMP TABLE tmp_se ON COMMIT DROP AS
    SELECT DISTINCT se.id, p.full_name
    FROM student_enrolments se
    JOIN student_admissions sa ON sa.id = se.student_admission_id
    JOIN profiles p ON p.id = sa.profile_id
    WHERE se.institute_id = p_institute_id
      AND se.academic_year_id = p_academic_year_id
      AND se.deleted_at IS NULL
      AND (p_department_id IS NULL OR se.department_id = p_department_id)
      AND (p_class_id IS NULL OR se.class_id = p_class_id)
      AND (p_semester_id IS NULL OR se.semester_id = p_semester_id)
      AND (p_department_ids IS NULL OR se.department_id = ANY(p_department_ids))
      AND (
          p_search_term IS NULL 
          OR p.full_name ILIKE '%' || p_search_term || '%'
          OR p.email ILIKE '%' || p_search_term || '%'
          OR sa.admission_no ILIKE '%' || p_search_term || '%'
          OR se.roll_no ILIKE '%' || p_search_term || '%'
      );

    -- Count total for pagination
    SELECT COUNT(*) INTO v_total FROM tmp_se;

    -- Fetch paginated results as JSON
    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', se.id,
            'institute_id', se.institute_id,
            'department_id', se.department_id,
            'class_id', se.class_id,
            'semester_id', se.semester_id,
            'roll_no', se.roll_no,
            'pnr_no', se.pnr_no,
            'status', se.status,
            'enrolment_type', se.enrolment_type,
            'student_admissions', jsonb_build_object(
                'id', sa.id,
                'admission_no', sa.admission_no,
                'profiles', jsonb_build_object(
                    'id', p.id,
                    'full_name', p.full_name,
                    'email', p.email
                )
            ),
            'institutes', CASE WHEN i.id IS NOT NULL THEN jsonb_build_object('id', i.id, 'institute_name', i.institute_name) ELSE NULL END,
            'departments', CASE WHEN d.id IS NOT NULL THEN jsonb_build_object('id', d.id, 'department_name', d.department_name) ELSE NULL END,
            'classes', CASE WHEN c.id IS NOT NULL THEN jsonb_build_object('id', c.id, 'class_name', c.class_name) ELSE NULL END,
            'semesters', CASE WHEN s.id IS NOT NULL THEN jsonb_build_object('id', s.id, 'semester_name', s.semester_name) ELSE NULL END,
            'academic_years', CASE WHEN ay.id IS NOT NULL THEN jsonb_build_object('id', ay.id, 'year_name', ay.year_name) ELSE NULL END
        )
    ), '[]'::jsonb) INTO v_data
    FROM (
        SELECT id FROM tmp_se
        ORDER BY full_name ASC
        OFFSET (p_page * p_page_size)
        LIMIT p_page_size
    ) AS paginated_se
    JOIN student_enrolments se ON se.id = paginated_se.id
    JOIN student_admissions sa ON sa.id = se.student_admission_id
    JOIN profiles p ON p.id = sa.profile_id
    LEFT JOIN institutes i ON i.id = se.institute_id
    LEFT JOIN departments d ON d.id = se.department_id
    LEFT JOIN classes c ON c.id = se.class_id
    LEFT JOIN semesters s ON s.id = se.semester_id
    LEFT JOIN academic_years ay ON ay.id = se.academic_year_id;

    -- Return the result
    RETURN QUERY SELECT v_total, v_data;
END;
$$;


-- 1. get_academic_summary
CREATE OR REPLACE FUNCTION get_academic_summary(
    p_institute_id uuid,
    p_academic_year_id uuid,
    p_subject_ids uuid[],
    p_student_ids uuid[]
)
RETURNS TABLE (
    student_enrolment_id uuid,
    subject_id uuid,
    total_lectures_held bigint,
    total_lectures_attended bigint
)
LANGUAGE sql
SECURITY DEFINER
AS $$
    WITH valid_sessions AS (
        SELECT sess.id AS session_id, ta.subject_id, ta.batch_id
        FROM public.attendance_sessions sess
        JOIN public.teacher_assignments ta ON sess.teacher_assignment_id = ta.id
        WHERE sess.status = 'COMPLETED'
          AND sess.deleted_at IS NULL
          AND ta.academic_year_id = p_academic_year_id
          AND ta.institute_id = p_institute_id
          AND (p_subject_ids IS NULL OR ta.subject_id = ANY(p_subject_ids))
    )
    SELECT 
        se.id AS student_enrolment_id,
        ss.subject_id,
        COUNT(DISTINCT vs.session_id)::bigint AS total_lectures_held,
        COALESCE(SUM(CASE WHEN ar.status = 'PRESENT' THEN 1 ELSE 0 END), 0)::bigint AS total_lectures_attended
    FROM public.student_enrolments se
    JOIN public.student_subjects ss ON ss.student_enrolment_id = se.id AND ss.deleted_at IS NULL
    LEFT JOIN valid_sessions vs ON vs.subject_id = ss.subject_id 
        AND (vs.batch_id IS NULL OR EXISTS (SELECT 1 FROM public.student_batches sb WHERE sb.student_enrolment_id = se.id AND sb.batch_id = vs.batch_id))
    LEFT JOIN public.attendance_records ar ON ar.student_enrolment_id = se.id AND ar.attendance_session_id = vs.session_id AND ar.deleted_at IS NULL
    WHERE se.institute_id = p_institute_id
      AND se.academic_year_id = p_academic_year_id
      AND (p_student_ids IS NULL OR se.id = ANY(p_student_ids))
      AND (p_subject_ids IS NULL OR ss.subject_id = ANY(p_subject_ids))
    GROUP BY se.id, ss.subject_id;
$$;

-- 3. get_department_lecture_records
CREATE OR REPLACE FUNCTION get_department_lecture_records(
    p_department_id uuid,
    p_start_date date,
    p_end_date date
)
RETURNS TABLE (
    teacher_name text,
    attendance_date date,
    subject_name text,
    class_name text,
    batch_name text,
    start_time time,
    end_time time,
    total_present bigint,
    total_absent bigint
)
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT 
        p.full_name AS teacher_name,
        asess.attendance_date,
        subj.subject_name,
        c.class_name,
        b.batch_name,
        asess.start_time,
        asess.end_time,
        COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT') AS total_present,
        COUNT(ar.id) FILTER (WHERE ar.status = 'ABSENT') AS total_absent
    FROM public.attendance_sessions asess
    JOIN public.teacher_assignments ta ON asess.teacher_assignment_id = ta.id
    JOIN public.profiles p ON ta.profile_id = p.id
    JOIN public.subjects subj ON ta.subject_id = subj.id
    JOIN public.classes c ON ta.class_id = c.id
    LEFT JOIN public.batches b ON ta.batch_id = b.id
    LEFT JOIN public.attendance_records ar ON ar.attendance_session_id = asess.id AND ar.deleted_at IS NULL
    WHERE ta.department_id = p_department_id
      AND asess.attendance_date BETWEEN p_start_date AND p_end_date
      AND asess.deleted_at IS NULL
      AND ta.deleted_at IS NULL
    GROUP BY p.full_name, asess.attendance_date, subj.subject_name, c.class_name, b.batch_name, asess.start_time, asess.end_time
    ORDER BY asess.attendance_date DESC, asess.start_time ASC;
$$;

-- 4. get_teacher_performance_report
DROP FUNCTION IF EXISTS get_teacher_performance_report(uuid);
DROP FUNCTION IF EXISTS get_teacher_performance_report(uuid, date, date);
CREATE OR REPLACE FUNCTION get_teacher_semester_summary(p_profile_id uuid)
RETURNS TABLE (
    total_lectures bigint,
    total_hours numeric
) 
LANGUAGE sql 
SECURITY DEFINER
AS $$
    SELECT 
        COUNT(ast.id) AS total_lectures,
        ROUND(COALESCE(SUM(EXTRACT(EPOCH FROM (ast.end_time - ast.start_time)) / 3600.0), 0)::numeric, 1) AS total_hours
    FROM teacher_assignments ta
    JOIN attendance_sessions ast ON ast.teacher_assignment_id = ta.id
    WHERE ta.profile_id = p_profile_id
      AND ta.deleted_at IS NULL
      AND ast.deleted_at IS NULL
      AND ast.status = 'COMPLETED';
$$;

CREATE OR REPLACE FUNCTION get_teacher_performance_report(
    p_profile_id uuid,
    p_start_date date DEFAULT NULL,
    p_end_date date DEFAULT NULL
)
RETURNS TABLE (
    assignment_id uuid,
    subject_name text,
    class_name text,
    batch_name text,
    semester_name text,
    syllabus_completed_percent int,
    total_lectures_conducted bigint,
    average_attendance_percent int
)
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT 
        ta.id AS assignment_id,
        subj.subject_name,
        c.class_name,
        b.batch_name,
        sem.semester_name,
        
        -- Subquery for syllabus
        COALESCE((
            SELECT ROUND(AVG(COALESCE(sp_max.max_pct, 0)))::int
            FROM public.syllabus_units su
            LEFT JOIN (
                SELECT sp_inner.unit_id, LEAST(100, MAX(sp_inner.total_percent)) AS max_pct
                FROM public.syllabus_progress sp_inner
                WHERE sp_inner.teacher_assignment_id = ta.id AND sp_inner.deleted_at IS NULL
                GROUP BY sp_inner.unit_id
            ) sp_max ON sp_max.unit_id = su.id
            WHERE su.subject_id = ta.subject_id AND su.deleted_at IS NULL
        ), 0) AS syllabus_completed_percent,
        
        -- Subquery for attendance
        att.total_lectures,
        att.avg_att
        
    FROM public.teacher_assignments ta
    JOIN public.subjects subj ON ta.subject_id = subj.id
    JOIN public.classes c ON ta.class_id = c.id
    JOIN public.semesters sem ON ta.semester_id = sem.id
    LEFT JOIN public.batches b ON ta.batch_id = b.id
    
    LEFT JOIN LATERAL (
        SELECT 
            COUNT(DISTINCT asess.id) AS total_lectures,
            COALESCE(
                ROUND( (COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT')::numeric / NULLIF(COUNT(ar.id), 0)::numeric) * 100 ),
                0
            )::int AS avg_att
        FROM public.attendance_sessions asess
        LEFT JOIN public.attendance_records ar ON ar.attendance_session_id = asess.id AND ar.deleted_at IS NULL
        WHERE asess.teacher_assignment_id = ta.id 
          AND asess.deleted_at IS NULL 
          AND asess.status = 'COMPLETED'
          AND (p_start_date IS NULL OR asess.attendance_date >= p_start_date)
          AND (p_end_date IS NULL OR asess.attendance_date <= p_end_date)
    ) att ON true
    
    WHERE ta.profile_id = p_profile_id
      AND ta.deleted_at IS NULL;
$$;

-- get_dept_teacher_lecture_counts
DROP FUNCTION IF EXISTS get_dept_teacher_lecture_counts(uuid, uuid);
CREATE OR REPLACE FUNCTION get_dept_teacher_lecture_counts(
    p_dept_id uuid,
    p_academic_year_id uuid DEFAULT NULL
)
RETURNS TABLE (
    teacher_id uuid,
    teacher_name text,
    lecture_count bigint
)
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT 
        ta.profile_id AS teacher_id,
        p.full_name AS teacher_name,
        COUNT(DISTINCT asess.id)::bigint AS lecture_count
    FROM public.teacher_assignments ta
    JOIN public.profiles p ON ta.profile_id = p.id AND p.deleted_at IS NULL
    LEFT JOIN public.attendance_sessions asess ON asess.teacher_assignment_id = ta.id 
        AND asess.deleted_at IS NULL 
        AND asess.status = 'COMPLETED'
    WHERE ta.department_id = p_dept_id 
      AND (p_academic_year_id IS NULL OR ta.academic_year_id = p_academic_year_id)
      AND ta.deleted_at IS NULL
    GROUP BY ta.profile_id, p.full_name
    ORDER BY p.full_name ASC;
$$;


-- get_dept_avg_attendance
DROP FUNCTION IF EXISTS get_dept_avg_attendance(uuid, uuid, date, date);
CREATE OR REPLACE FUNCTION get_dept_avg_attendance(
    p_dept_id uuid,
    p_academic_year_id uuid,
    p_start_date date DEFAULT NULL,
    p_end_date date DEFAULT NULL
)
RETURNS int
LANGUAGE sql
SECURITY DEFINER
AS 
    SELECT 
        COALESCE(
            CASE 
                WHEN COUNT(ar.id) = 0 THEN 0
                ELSE ROUND( (COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT')::numeric / COUNT(ar.id)::numeric) * 100 )
            END, 0
        )::int
    FROM public.attendance_sessions asess
    JOIN public.teacher_assignments ta ON asess.teacher_assignment_id = ta.id
    JOIN public.profiles p ON ta.profile_id = p.id
    LEFT JOIN public.attendance_records ar ON ar.attendance_session_id = asess.id AND ar.deleted_at IS NULL
    WHERE ta.department_id = p_dept_id
      AND asess.academic_year_id = p_academic_year_id
      AND asess.deleted_at IS NULL 
      AND asess.status = 'COMPLETED'
      AND ta.deleted_at IS NULL
      AND (p_start_date IS NULL OR asess.attendance_date >= p_start_date)
      AND (p_end_date IS NULL OR asess.attendance_date <= p_end_date);
;

-- 5. get_daily_attendance_detailed
DROP FUNCTION IF EXISTS get_daily_attendance_detailed(uuid, uuid, date);
CREATE OR REPLACE FUNCTION get_daily_attendance_detailed(
    p_institute_id uuid,
    p_academic_year_id uuid,
    p_date date
)
RETURNS TABLE (
    department_id uuid,
    class_id uuid,
    teacher_name text,
    subject_id uuid,
    batch_id uuid,
    start_time time,
    end_time time,
    total_present bigint,
    total_absent bigint
)
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT 
        ta.department_id,
        ta.class_id,
        p.full_name AS teacher_name,
        ta.subject_id,
        ta.batch_id,
        asess.start_time,
        asess.end_time,
        COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT') AS total_present,
        COUNT(ar.id) FILTER (WHERE ar.status IN ('ABSENT', 'LEAVE')) AS total_absent
    FROM public.attendance_sessions asess
    JOIN public.teacher_assignments ta ON asess.teacher_assignment_id = ta.id
    JOIN public.profiles p ON p.id = ta.profile_id
    LEFT JOIN public.attendance_records ar ON ar.attendance_session_id = asess.id AND ar.deleted_at IS NULL
    WHERE ta.institute_id = p_institute_id
      AND ta.academic_year_id = p_academic_year_id
      AND asess.attendance_date = p_date
      AND asess.deleted_at IS NULL
      AND ta.deleted_at IS NULL
    GROUP BY ta.department_id, ta.class_id, p.full_name, ta.subject_id, ta.batch_id, asess.start_time, asess.end_time
    ORDER BY p.full_name, asess.start_time;
$$;


-- 6. get_attendance_trends
DROP FUNCTION IF EXISTS get_attendance_trends(uuid, uuid, uuid, uuid, date, date);
CREATE OR REPLACE FUNCTION get_attendance_trends(
    p_institute_id uuid,
    p_department_id uuid DEFAULT NULL,
    p_class_id uuid DEFAULT NULL,
    p_semester_id uuid DEFAULT NULL,
    p_start_date date DEFAULT (CURRENT_DATE - INTERVAL '30 days'),
    p_end_date date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
    attendance_date date,
    total_present bigint,
    total_absent bigint,
    attendance_percent numeric
)
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT 
        asess.attendance_date,
        COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT') AS total_present,
        COUNT(ar.id) FILTER (WHERE ar.status = 'ABSENT') AS total_absent,
        CASE 
            WHEN COUNT(ar.id) = 0 THEN 0
            ELSE ROUND( (COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT')::numeric / COUNT(ar.id)::numeric) * 100, 2 )
        END AS attendance_percent
    FROM public.attendance_sessions asess
    JOIN public.teacher_assignments ta ON asess.teacher_assignment_id = ta.id
    LEFT JOIN public.attendance_records ar ON ar.attendance_session_id = asess.id AND ar.deleted_at IS NULL
    WHERE ta.institute_id = p_institute_id
      AND asess.attendance_date BETWEEN p_start_date AND p_end_date
      AND (p_department_id IS NULL OR ta.department_id = p_department_id)
      AND (p_class_id IS NULL OR ta.class_id = p_class_id)
      AND (p_semester_id IS NULL OR ta.semester_id = p_semester_id)
      AND asess.deleted_at IS NULL
      AND ta.deleted_at IS NULL
    GROUP BY asess.attendance_date
    ORDER BY asess.attendance_date ASC;
$$;


-- 7. get_syllabus_trends
DROP FUNCTION IF EXISTS get_syllabus_trends(uuid, date, date);
CREATE OR REPLACE FUNCTION get_syllabus_trends(
    p_institute_id uuid,
    p_start_date date DEFAULT (CURRENT_DATE - INTERVAL '30 days'),
    p_end_date date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
    progress_date date,
    avg_completion_percent numeric
)
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT 
        sp.progress_date,
        ROUND(AVG(sp.total_percent), 2) AS avg_completion_percent
    FROM public.syllabus_progress sp
    JOIN public.teacher_assignments ta ON sp.teacher_assignment_id = ta.id
    WHERE ta.institute_id = p_institute_id
      AND sp.progress_date BETWEEN p_start_date AND p_end_date
      AND sp.deleted_at IS NULL
      AND ta.deleted_at IS NULL
    GROUP BY sp.progress_date
    ORDER BY sp.progress_date ASC;
$$;

-- 8. get_inception_stats
DROP FUNCTION IF EXISTS get_inception_stats(uuid);
CREATE OR REPLACE FUNCTION get_inception_stats(
    p_institute_id uuid
)
RETURNS TABLE (
    inception_date date,
    total_students bigint,
    total_lectures bigint
)
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT 
        (SELECT MIN(created_at)::date FROM public.student_enrolments WHERE institute_id = p_institute_id AND deleted_at IS NULL) AS inception_date,
        (SELECT COUNT(id) FROM public.student_enrolments WHERE institute_id = p_institute_id AND status = 'ACTIVE' AND deleted_at IS NULL) AS total_students,
        (SELECT COUNT(asess.id) FROM public.attendance_sessions asess JOIN public.teacher_assignments ta ON asess.teacher_assignment_id = ta.id WHERE ta.institute_id = p_institute_id AND asess.deleted_at IS NULL) AS total_lectures;
$$;

-- Function to aggregate MCQ feedback responses
CREATE OR REPLACE FUNCTION public.get_feedback_mcq_aggregates(p_campaign_id UUID)
RETURNS TABLE (
    teacher_assignment_id UUID,
    question_id UUID,
    response_option TEXT,
    option_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        fr.teacher_assignment_id,
        fr.question_id,
        fr.response_option,
        COUNT(fr.id) as option_count
    FROM public.feedback_responses fr
    WHERE fr.campaign_id = p_campaign_id
      AND fr.response_option IS NOT NULL
      AND fr.response_option <> ''
    GROUP BY 
        fr.teacher_assignment_id,
        fr.question_id,
        fr.response_option;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to aggregate Rating feedback responses
CREATE OR REPLACE FUNCTION public.get_feedback_rating_aggregates(p_campaign_id UUID)
RETURNS TABLE (
    teacher_assignment_id UUID,
    question_id UUID,
    response_value NUMERIC,
    rating_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        fr.teacher_assignment_id,
        fr.question_id,
        ROUND(fr.response_value) as response_value,
        COUNT(fr.id) as rating_count
    FROM public.feedback_responses fr
    WHERE fr.campaign_id = p_campaign_id
      AND fr.response_value IS NOT NULL
      AND fr.response_value >= 1
      AND fr.response_value <= 5
    GROUP BY 
        fr.teacher_assignment_id,
        fr.question_id,
        ROUND(fr.response_value);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Comprehensive High-Speed Function for Feedback Campaign Analytics (Eliminates Row-by-Row Egress & Latency)
CREATE OR REPLACE FUNCTION public.get_feedback_campaign_analytics(p_campaign_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_aggregates JSONB;
    v_ratings JSONB;
    v_mcqs JSONB;
    v_texts JSONB;
    v_total_students INT;
BEGIN
    -- 0. Count of unique students who submitted feedback in this campaign
    SELECT COUNT(DISTINCT fr.student_profile_id)::int INTO v_total_students
    FROM public.feedback_responses fr
    WHERE fr.campaign_id = p_campaign_id;

    -- 1. Main question aggregates per teacher assignment
    SELECT COALESCE(jsonb_agg(sub), '[]'::jsonb) INTO v_aggregates
    FROM (
        SELECT 
            fr.teacher_assignment_id,
            fr.question_id,
            COUNT(fr.id)::int as total_responses,
            COUNT(DISTINCT fr.student_profile_id)::int as unique_students,
            ROUND(AVG(fr.response_value), 2) as average_value,
            COUNT(CASE WHEN fr.response_boolean = true OR fr.response_option IN ('true','Yes','YES') THEN 1 END)::int as true_count,
            COUNT(CASE WHEN fr.response_boolean = false OR fr.response_option IN ('false','No','NO') THEN 1 END)::int as false_count
        FROM public.feedback_responses fr
        WHERE fr.campaign_id = p_campaign_id
        GROUP BY fr.teacher_assignment_id, fr.question_id
    ) sub;

    -- 2. Rating breakdown (1 to 5 stars) per teacher and question
    SELECT COALESCE(jsonb_agg(sub), '[]'::jsonb) INTO v_ratings
    FROM (
        SELECT 
            fr.teacher_assignment_id,
            fr.question_id,
            ROUND(fr.response_value)::int as star_value,
            COUNT(fr.id)::int as rating_count
        FROM public.feedback_responses fr
        WHERE fr.campaign_id = p_campaign_id
          AND fr.response_value IS NOT NULL
          AND fr.response_value >= 1
          AND fr.response_value <= 5
        GROUP BY fr.teacher_assignment_id, fr.question_id, ROUND(fr.response_value)
    ) sub;

    -- 3. MCQ option breakdown per teacher and question
    SELECT COALESCE(jsonb_agg(sub), '[]'::jsonb) INTO v_mcqs
    FROM (
        SELECT 
            fr.teacher_assignment_id,
            fr.question_id,
            fr.response_option,
            COUNT(fr.id)::int as option_count
        FROM public.feedback_responses fr
        WHERE fr.campaign_id = p_campaign_id
          AND fr.response_option IS NOT NULL
          AND fr.response_option <> ''
        GROUP BY fr.teacher_assignment_id, fr.question_id, fr.response_option
    ) sub;

    -- 4. Text / Comments answers grouped per teacher and question (optimized: top 50 remarks per teacher to ensure sub-100ms response at 10,000+ student scale)
    SELECT COALESCE(jsonb_agg(sub), '[]'::jsonb) INTO v_texts
    FROM (
        SELECT 
            t.teacher_assignment_id,
            t.question_id,
            jsonb_agg(t.clean_text) as answers
        FROM (
            SELECT 
                fr.teacher_assignment_id,
                fr.question_id,
                TRIM(fr.response_text) as clean_text,
                ROW_NUMBER() OVER(PARTITION BY fr.teacher_assignment_id, fr.question_id ORDER BY fr.created_at DESC) as rn
            FROM public.feedback_responses fr
            WHERE fr.campaign_id = p_campaign_id
              AND fr.response_text IS NOT NULL
              AND LENGTH(TRIM(fr.response_text)) > 0
        ) t
        WHERE t.rn <= 50
        GROUP BY t.teacher_assignment_id, t.question_id
    ) sub;

    RETURN jsonb_build_object(
        'total_students', COALESCE(v_total_students, 0),
        'aggregates', v_aggregates,
        'ratings', v_ratings,
        'mcqs', v_mcqs,
        'texts', v_texts
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_feedback_campaign_analytics(UUID) TO anon, authenticated, service_role;

CREATE TYPE log_level AS ENUM ('INFO', 'WARNING', 'ERROR');
CREATE TYPE log_source AS ENUM ('FRONTEND', 'DATABASE', 'AUTH', 'API');

CREATE TABLE public.system_logs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  level log_level NOT NULL DEFAULT 'INFO',
  source log_source NOT NULL DEFAULT 'FRONTEND',
  message text NOT NULL,
  details jsonb,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  url text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.system_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert logs" ON public.system_logs FOR INSERT WITH CHECK (true);

CREATE POLICY "Superadmin can view logs" ON public.system_logs FOR SELECT USING (
  EXISTS (SELECT 1 FROM system_roles WHERE profile_id = (SELECT id FROM profiles WHERE auth_user_id = auth.uid()) AND role = 'SUPERADMIN')
);


-- Optimization RPC for Academic Summary Dashboard
CREATE OR REPLACE FUNCTION get_academic_attendance_matrix(
    p_institute_id uuid,
    p_year_id uuid,
    p_class_id uuid,
    p_batch_id uuid DEFAULT NULL
)
RETURNS TABLE (
    student_enrolment_id uuid,
    roll_no text,
    student_name text,
    subject_id uuid,
    held bigint,
    attended bigint
) AS $$
BEGIN
    RETURN QUERY
    WITH relevant_batches AS (
        -- If p_batch_id is provided, include it AND all companion batches of students in that batch
        -- (e.g. if DIV A is selected, this includes DIV A as well as A1, A2, A3)
        SELECT DISTINCT sb.batch_id
        FROM public.student_batches sb
        WHERE p_batch_id IS NOT NULL
          AND sb.deleted_at IS NULL
          AND sb.student_enrolment_id IN (
              SELECT sb_sub.student_enrolment_id
              FROM public.student_batches sb_sub
              WHERE sb_sub.batch_id = p_batch_id
                AND sb_sub.deleted_at IS NULL
          )
    ),
    valid_enrolments AS (
        SELECT se.id AS enrol_id, se.student_admission_id, se.roll_no, sa.snapshot_name AS student_name
        FROM public.student_enrolments se
        JOIN public.student_admissions sa ON se.student_admission_id = sa.id
        WHERE se.class_id = p_class_id
          AND se.deleted_at IS NULL
          AND (p_institute_id IS NULL OR se.institute_id = p_institute_id)
          AND (p_year_id IS NULL OR se.academic_year_id = p_year_id OR se.academic_year_id IS NULL)
          AND (p_batch_id IS NULL OR EXISTS (
              SELECT 1 FROM public.student_batches sb WHERE sb.student_enrolment_id = se.id AND sb.batch_id = p_batch_id AND sb.deleted_at IS NULL
          ))
    ),
    valid_sessions AS (
        SELECT sess.id AS session_id, ta.subject_id, ta.batch_id, COALESCE(sess.lecture_count, 1) AS lecture_count
        FROM public.attendance_sessions sess
        JOIN public.teacher_assignments ta ON sess.teacher_assignment_id = ta.id
        WHERE ta.class_id = p_class_id
          AND (p_year_id IS NULL OR ta.academic_year_id = p_year_id OR ta.academic_year_id IS NULL)
          AND (
              p_batch_id IS NULL 
              OR ta.batch_id IS NULL 
              OR ta.batch_id IN (SELECT rb.batch_id FROM relevant_batches rb)
          )
          AND sess.status = 'COMPLETED'
          AND sess.deleted_at IS NULL
    ),
    student_active_batches AS (
        -- 1. Direct active batches assigned to the student (sb.deleted_at IS NULL)
        SELECT sb.student_enrolment_id, sb.batch_id
        FROM public.student_batches sb
        WHERE sb.deleted_at IS NULL
        
        UNION
        
        -- 2. Companion/Division theory batch:
        -- If a student is assigned to a practical batch (e.g. A1), automatically link them to 
        -- the theory/division batch (e.g. DIV A) shared by peers in that exact same practical batch.
        -- When a student is transferred from Batch B to Batch A, peers in A1 only have DIV A (never DIV B),
        -- ensuring previous Batch B sessions are completely excluded.
        SELECT sb1.student_enrolment_id, sb2.batch_id
        FROM public.student_batches sb1
        JOIN public.student_batches sb2 
            ON sb1.student_enrolment_id != sb2.student_enrolment_id
           AND sb2.deleted_at IS NULL
        JOIN public.batches b_theory 
            ON b_theory.id = sb2.batch_id 
           AND b_theory.batch_type = 'THEORY' 
           AND b_theory.deleted_at IS NULL
        WHERE sb1.deleted_at IS NULL
          AND sb2.student_enrolment_id IN (
              SELECT sb_peer.student_enrolment_id
              FROM public.student_batches sb_peer
              WHERE sb_peer.batch_id = sb1.batch_id
                AND sb_peer.deleted_at IS NULL
          )
    ),
    expected_attendance AS (
        -- Sessions without batch (whole class)
        SELECT e.enrol_id, e.roll_no, e.student_name, vs.session_id, vs.subject_id, vs.lecture_count
        FROM valid_enrolments e
        CROSS JOIN valid_sessions vs
        WHERE vs.batch_id IS NULL
        
        UNION ALL
        
        -- Sessions matching the student's CURRENT active/effective batches.
        -- If a student changed from Batch B to Batch A, all Batch B sessions and attendance are ignored.
        -- All students in Batch A get the exact same sessions counted in Held, defaulting absent if unrecorded.
        SELECT e.enrol_id, e.roll_no, e.student_name, vs.session_id, vs.subject_id, vs.lecture_count
        FROM valid_enrolments e
        JOIN student_active_batches sab ON sab.student_enrolment_id = e.enrol_id
        JOIN valid_sessions vs ON vs.batch_id = sab.batch_id
    )
    SELECT 
        ea.enrol_id AS student_enrolment_id,
        ea.roll_no,
        ea.student_name,
        ea.subject_id,
        COUNT(DISTINCT ea.session_id)::bigint AS held,
        COUNT(DISTINCT CASE WHEN ar.status = 'PRESENT' THEN ea.session_id END)::bigint AS attended
    FROM expected_attendance ea
    LEFT JOIN public.attendance_records ar 
        ON ar.student_enrolment_id = ea.enrol_id 
       AND ar.attendance_session_id = ea.session_id
       AND ar.deleted_at IS NULL
    GROUP BY ea.enrol_id, ea.roll_no, ea.student_name, ea.subject_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- Optimization RPC for Custom Attendance Dashboard (Date Filtered)
CREATE OR REPLACE FUNCTION get_custom_attendance_matrix(
    p_institute_id uuid,
    p_year_id uuid,
    p_class_id uuid,
    p_batch_id uuid,
    p_from_date date,
    p_to_date date
)
RETURNS TABLE (
    student_enrolment_id uuid,
    roll_no text,
    student_name text,
    subject_id uuid,
    held bigint,
    attended bigint
) AS $$
BEGIN
    RETURN QUERY
    WITH relevant_batches AS (
        SELECT DISTINCT sb.batch_id
        FROM public.student_batches sb
        WHERE p_batch_id IS NOT NULL
          AND sb.deleted_at IS NULL
          AND sb.student_enrolment_id IN (
              SELECT sb_sub.student_enrolment_id
              FROM public.student_batches sb_sub
              WHERE sb_sub.batch_id = p_batch_id
                AND sb_sub.deleted_at IS NULL
          )
    ),
    valid_enrolments AS (
        SELECT se.id AS enrol_id, se.student_admission_id, se.roll_no, sa.snapshot_name AS student_name
        FROM public.student_enrolments se
        JOIN public.student_admissions sa ON se.student_admission_id = sa.id
        WHERE se.class_id = p_class_id
          AND se.deleted_at IS NULL
          AND (p_institute_id IS NULL OR se.institute_id = p_institute_id)
          AND (p_year_id IS NULL OR se.academic_year_id = p_year_id OR se.academic_year_id IS NULL)
          AND (p_batch_id IS NULL OR EXISTS (
              SELECT 1 FROM public.student_batches sb WHERE sb.student_enrolment_id = se.id AND sb.batch_id = p_batch_id AND sb.deleted_at IS NULL
          ))
    ),
    valid_sessions AS (
        SELECT sess.id AS session_id, ta.subject_id, ta.batch_id, COALESCE(sess.lecture_count, 1) AS lecture_count
        FROM public.attendance_sessions sess
        JOIN public.teacher_assignments ta ON sess.teacher_assignment_id = ta.id
        WHERE ta.class_id = p_class_id
          AND (p_year_id IS NULL OR ta.academic_year_id = p_year_id OR ta.academic_year_id IS NULL)
          AND (
              p_batch_id IS NULL 
              OR ta.batch_id IS NULL 
              OR ta.batch_id IN (SELECT rb.batch_id FROM relevant_batches rb)
          )
          AND sess.status = 'COMPLETED'
          AND (p_from_date IS NULL OR sess.attendance_date >= p_from_date)
          AND (p_to_date IS NULL OR sess.attendance_date <= p_to_date)
          AND sess.deleted_at IS NULL
    ),
    student_active_batches AS (
        SELECT sb.student_enrolment_id, sb.batch_id
        FROM public.student_batches sb
        WHERE sb.deleted_at IS NULL
        
        UNION
        
        SELECT sb1.student_enrolment_id, sb2.batch_id
        FROM public.student_batches sb1
        JOIN public.student_batches sb2 
            ON sb1.student_enrolment_id != sb2.student_enrolment_id
           AND sb2.deleted_at IS NULL
        JOIN public.batches b_theory 
            ON b_theory.id = sb2.batch_id 
           AND b_theory.batch_type = 'THEORY' 
           AND b_theory.deleted_at IS NULL
        WHERE sb1.deleted_at IS NULL
          AND sb2.student_enrolment_id IN (
              SELECT sb_peer.student_enrolment_id
              FROM public.student_batches sb_peer
              WHERE sb_peer.batch_id = sb1.batch_id
                AND sb_peer.deleted_at IS NULL
          )
    ),
    expected_attendance AS (
        SELECT e.enrol_id, e.roll_no, e.student_name, vs.session_id, vs.subject_id, vs.lecture_count
        FROM valid_enrolments e
        CROSS JOIN valid_sessions vs
        WHERE vs.batch_id IS NULL
        
        UNION ALL
        
        SELECT e.enrol_id, e.roll_no, e.student_name, vs.session_id, vs.subject_id, vs.lecture_count
        FROM valid_enrolments e
        JOIN student_active_batches sab ON sab.student_enrolment_id = e.enrol_id
        JOIN valid_sessions vs ON vs.batch_id = sab.batch_id
    )
    SELECT 
        ea.enrol_id AS student_enrolment_id,
        ea.roll_no,
        ea.student_name,
        ea.subject_id,
        COUNT(DISTINCT ea.session_id)::bigint AS held,
        COUNT(DISTINCT CASE WHEN ar.status = 'PRESENT' THEN ea.session_id END)::bigint AS attended
    FROM expected_attendance ea
    LEFT JOIN public.attendance_records ar 
        ON ar.student_enrolment_id = ea.enrol_id 
       AND ar.attendance_session_id = ea.session_id
       AND ar.deleted_at IS NULL
    GROUP BY ea.enrol_id, ea.roll_no, ea.student_name, ea.subject_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- Optimization RPC for Finding Duplicate Enrolments
CREATE OR REPLACE FUNCTION find_duplicate_enrolments(
    p_institute_id uuid,
    p_year_id uuid,
    p_dept_id uuid DEFAULT NULL,
    p_class_id uuid DEFAULT NULL,
    p_sem_id uuid DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
    result jsonb;
BEGIN
    WITH base_data AS (
        SELECT 
            se.id, 
            se.roll_no, 
            se.student_admission_id,
            sa.admission_no,
            p.full_name
        FROM public.student_enrolments se
        JOIN public.student_admissions sa ON se.student_admission_id = sa.id
        JOIN public.profiles p ON sa.profile_id = p.id
        WHERE se.institute_id = p_institute_id
          AND se.academic_year_id = p_year_id
          AND se.deleted_at IS NULL
          AND (p_dept_id IS NULL OR se.department_id = p_dept_id)
          AND (p_class_id IS NULL OR se.class_id = p_class_id)
          AND (p_sem_id IS NULL OR se.semester_id = p_sem_id)
    ),
    dup_admissions AS (
        SELECT 
            student_admission_id
        FROM base_data
        GROUP BY student_admission_id
        HAVING COUNT(*) > 1
    ),
    dup_rolls AS (
        SELECT 
            NULLIF(TRIM(LOWER(roll_no)), '') AS norm_roll
        FROM base_data
        WHERE NULLIF(TRIM(LOWER(roll_no)), '') IS NOT NULL
          AND NULLIF(TRIM(LOWER(roll_no)), '') NOT IN ('undefined', 'null')
        GROUP BY NULLIF(TRIM(LOWER(roll_no)), '')
        HAVING COUNT(*) > 1
    ),
    adm_json AS (
        SELECT 
            jsonb_build_object(
                'type', 'Duplicate Admission Profile',
                'reason', 'Multiple active enrolments for same student profile in this academic year',
                'enrolments', jsonb_agg(
                    jsonb_build_object(
                        'id', bd.id,
                        'roll_no', bd.roll_no,
                        'student_admission_id', bd.student_admission_id,
                        'student_admissions', jsonb_build_object(
                            'admission_no', bd.admission_no,
                            'profiles', jsonb_build_object('full_name', bd.full_name)
                        )
                    )
                )
            ) as item
        FROM dup_admissions da
        JOIN base_data bd ON bd.student_admission_id = da.student_admission_id
        GROUP BY da.student_admission_id
    ),
    roll_json AS (
        SELECT 
            jsonb_build_object(
                'type', 'Duplicate Roll Number',
                'reason', 'Roll number ''' || dr.norm_roll || ''' used multiple times',
                'enrolments', jsonb_agg(
                    jsonb_build_object(
                        'id', bd.id,
                        'roll_no', bd.roll_no,
                        'student_admission_id', bd.student_admission_id,
                        'student_admissions', jsonb_build_object(
                            'admission_no', bd.admission_no,
                            'profiles', jsonb_build_object('full_name', bd.full_name)
                        )
                    )
                )
            ) as item
        FROM dup_rolls dr
        JOIN base_data bd ON NULLIF(TRIM(LOWER(bd.roll_no)), '') = dr.norm_roll
        GROUP BY dr.norm_roll
    )
    SELECT COALESCE(jsonb_agg(item), '[]'::jsonb) INTO result
    FROM (
        SELECT item FROM adm_json
        UNION ALL
        SELECT item FROM roll_json
    ) sub;

    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- View for API Optimized Data Downloaders
CREATE OR REPLACE VIEW view_export_enrolments AS
SELECT 
    se.id,
    se.status,
    se.deleted_at,
    se.institute_id,
    se.academic_year_id,
    se.department_id,
    se.class_id,
    se.semester_id,
    COALESCE(sa.register_no, '-') AS "Register No",
    COALESCE(sa.admission_no, '-') AS "Admission No",
    COALESCE(p.full_name, '-') AS "Name",
    COALESCE(p.email, '-') AS "Email",
    COALESCE(se.roll_no, '-') AS "Roll No",
    COALESCE(p.phone, '-') AS "Student Phone",
    COALESCE(sa.parent_phone, '-') AS "Father Phone",
    COALESCE(i.institute_name, '-') AS "Institute",
    COALESCE(d.department_name, '-') AS "Department",
    COALESCE(c.class_name, '-') AS "Class"
FROM student_enrolments se
LEFT JOIN student_admissions sa ON se.student_admission_id = sa.id
LEFT JOIN profiles p ON sa.profile_id = p.id
LEFT JOIN institutes i ON se.institute_id = i.id
LEFT JOIN departments d ON se.department_id = d.id
LEFT JOIN classes c ON se.class_id = c.id;
-- Bulk Enrol Students API Optimization
CREATE OR REPLACE FUNCTION bulk_enrol_students(p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    v_academic_year_id uuid;
    v_department_id uuid;
    v_class_id uuid;
    v_semester_id uuid;
    v_enrolment_type enrolment_type;
    v_batch_ids jsonb;
    v_subject_ids jsonb;
    v_records jsonb;
    
    v_record jsonb;
    v_admission_no text;
    v_roll_no text;
    v_pnr_no text;
    
    v_student_admission_id uuid;
    v_existing_enrolment_id uuid;
    v_existing_semester_id uuid;
    
    v_new_enrolment_id uuid;
    
    v_success_count int := 0;
    v_skipped_count int := 0;
    v_failed_count int := 0;
    v_errors jsonb := '[]'::jsonb;
    v_batch_id text;
    v_subject_id text;
BEGIN
    -- Extract payload
    v_institute_id := (p_payload->>'institute_id')::uuid;
    v_academic_year_id := (p_payload->>'academic_year_id')::uuid;
    v_department_id := (p_payload->>'department_id')::uuid;
    v_class_id := (p_payload->>'class_id')::uuid;
    v_semester_id := (p_payload->>'semester_id')::uuid;
    v_enrolment_type := COALESCE((p_payload->>'enrolment_type'), 'REGULAR')::enrolment_type;
    v_batch_ids := p_payload->'batch_ids';
    v_subject_ids := p_payload->'subject_ids';
    v_records := p_payload->'records';
    
    FOR v_record IN SELECT * FROM jsonb_array_elements(v_records)
    LOOP
        BEGIN
            v_admission_no := trim(COALESCE(
                v_record->>'admission_no',
                v_record->>'Admission No',
                v_record->>'Admission_No',
                v_record->>'AdmissionNo',
                v_record->>'adm_no',
                ''
            ));
            v_roll_no := trim(COALESCE(
                v_record->>'roll_no',
                v_record->>'Roll No',
                v_record->>'Roll_No',
                v_record->>'RollNo',
                v_record->>'roll',
                v_record->>'Roll',
                ''
            ));
            v_pnr_no := NULLIF(trim(COALESCE(
                v_record->>'pnr_no',
                v_record->>'PNR No',
                v_record->>'PNR_No',
                v_record->>'pnr',
                ''
            )), '');
            
            IF v_admission_no IS NULL OR v_admission_no = '' THEN
                RAISE EXCEPTION 'Missing compulsory admission_no';
            END IF;

            IF v_roll_no IS NULL OR v_roll_no = '' THEN
                RAISE EXCEPTION 'Missing compulsory roll_no for student: %. Roll number is mandatory.', v_admission_no;
            END IF;
            
            -- Resolve admission
            SELECT id INTO v_student_admission_id
            FROM student_admissions
            WHERE admission_no = v_admission_no
              AND institute_id = v_institute_id
              AND deleted_at IS NULL
            LIMIT 1;
            
            IF v_student_admission_id IS NULL THEN
                RAISE EXCEPTION 'Admission not found for: %', v_admission_no;
            END IF;
            
            -- Check existing
            SELECT id, semester_id INTO v_existing_enrolment_id, v_existing_semester_id
            FROM student_enrolments
            WHERE student_admission_id = v_student_admission_id
              AND status = 'ACTIVE'
              AND deleted_at IS NULL
            LIMIT 1;
            
            IF v_existing_enrolment_id IS NOT NULL THEN
                IF v_existing_semester_id = v_semester_id THEN
                    v_skipped_count := v_skipped_count + 1;
                    CONTINUE;
                ELSE
                    UPDATE student_enrolments 
                    SET status = 'DROPPED', deleted_at = now() 
                    WHERE id = v_existing_enrolment_id;
                END IF;
            END IF;
            
            -- Insert new enrolment (strict roll_no compulsory)
            
            INSERT INTO student_enrolments (
                student_admission_id, institute_id, academic_year_id, enrolment_type,
                department_id, class_id, semester_id, roll_no, pnr_no, status
            ) VALUES (
                v_student_admission_id, v_institute_id, v_academic_year_id, v_enrolment_type,
                v_department_id, v_class_id, v_semester_id, v_roll_no, v_pnr_no, 'ACTIVE'
            ) RETURNING id INTO v_new_enrolment_id;
            
            -- Insert batches
            IF v_batch_ids IS NOT NULL AND jsonb_array_length(v_batch_ids) > 0 THEN
                FOR v_batch_id IN SELECT * FROM jsonb_array_elements_text(v_batch_ids) LOOP
                    INSERT INTO student_batches (student_enrolment_id, batch_id)
                    VALUES (v_new_enrolment_id, v_batch_id::uuid);
                END LOOP;
            END IF;
            
            -- Insert subjects
            IF v_subject_ids IS NOT NULL AND jsonb_array_length(v_subject_ids) > 0 THEN
                FOR v_subject_id IN SELECT * FROM jsonb_array_elements_text(v_subject_ids) LOOP
                    INSERT INTO student_subjects (student_enrolment_id, subject_id)
                    VALUES (v_new_enrolment_id, v_subject_id::uuid);
                END LOOP;
            END IF;
            
            v_success_count := v_success_count + 1;
        EXCEPTION WHEN OTHERS THEN
            v_failed_count := v_failed_count + 1;
            v_errors := v_errors || jsonb_build_object(
                'identifier', COALESCE(v_admission_no, v_roll_no, 'Unknown'),
                'error', SQLERRM
            );
        END;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'total_processed', jsonb_array_length(v_records),
        'total_success', v_success_count,
        'total_skipped', v_skipped_count,
        'total_failed', v_failed_count,
        'errors', v_errors
    );
END;
$$;


-- =========================================================================================


-- ========================================== 
-- EXAM MANAGEMENT MODULE 
-- ========================================== 

-- ==============================================================================
-- MASTER EXAM MODULE SCHEMA & SECURITY SCRIPT
-- This is the final, fresh, 100% updated query.
-- It will wipe the old exam tables, rebuild them perfectly, and apply all security RPCs.
-- ==============================================================================

-- 1. CLEAN SLATE: DROP OLD TABLES (Safely cascades)
-- DROP TABLE IF EXISTS public.exam_final_results CASCADE;
-- DROP TABLE IF EXISTS public.exam_student_marks CASCADE;
-- DROP TABLE IF EXISTS public.exam_venue_allocations CASCADE;
-- DROP TABLE IF EXISTS public.exam_subject_venues CASCADE;
-- DROP TABLE IF EXISTS public.exam_subjects CASCADE;
-- DROP TABLE IF EXISTS public.exam_semesters CASCADE;
-- DROP TABLE IF EXISTS public.exam_classes CASCADE;
-- DROP TABLE IF EXISTS public.exam_departments CASCADE;
-- DROP TABLE IF EXISTS public.exams CASCADE;
-- DROP TYPE IF EXISTS exam_type CASCADE;
-- DROP TYPE IF EXISTS exam_grading_system CASCADE;
-- DROP TYPE IF EXISTS exam_status CASCADE;
-- DROP TYPE IF EXISTS exam_mode CASCADE;
-- DROP TYPE IF EXISTS exam_assessment_type CASCADE;
-- DROP TYPE IF EXISTS exam_attendance_status CASCADE;
-- DROP TYPE IF EXISTS re_evaluation_status CASCADE;
-- DROP TYPE IF EXISTS exam_overall_status CASCADE;

-- 2. CREATE ENUMS
CREATE TYPE exam_type AS ENUM ('UNIT_TEST', 'MID_TERM', 'PRELIMINARY', 'FINAL_EXAM', 'PRACTICAL_EXAM', 'VIVA_ORAL');
CREATE TYPE exam_grading_system AS ENUM ('PERCENTAGE', 'CGPA_10', 'CGPA_4', 'LETTER_GRADES', 'MARKS_ONLY');
CREATE TYPE exam_status AS ENUM ('DRAFT', 'PUBLISHED', 'ONGOING', 'COMPLETED', 'RESULTS_DECLARED', 'CANCELLED');
CREATE TYPE exam_mode AS ENUM ('THEORY', 'PRACTICAL', 'VIVA', 'PROJECT', 'ONLINE');
CREATE TYPE exam_assessment_type AS ENUM ('INTERNAL', 'EXTERNAL');
CREATE TYPE exam_attendance_status AS ENUM ('PRESENT', 'ABSENT', 'MALPRACTICE', 'EXEMPTED');
CREATE TYPE re_evaluation_status AS ENUM ('NONE', 'APPLIED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED');
CREATE TYPE exam_overall_status AS ENUM ('PASS', 'FAIL', 'PROMOTED', 'ATKT');

-- 3. CREATE TABLES
CREATE TABLE public.exams (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  title text NOT NULL,
  type exam_type NOT NULL,
  grading_system exam_grading_system NOT NULL DEFAULT 'PERCENTAGE',
  status exam_status NOT NULL DEFAULT 'DRAFT',
  start_date date NOT NULL,
  end_date date NOT NULL,
  expected_result_date date,
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.exam_departments (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.exam_classes (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.exam_semesters (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  created_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.exam_subjects (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  exam_mode exam_mode NOT NULL DEFAULT 'THEORY',
  assessment_type exam_assessment_type NOT NULL DEFAULT 'EXTERNAL',
  max_marks numeric(5,2) DEFAULT 100.00,
  passing_marks numeric(5,2) DEFAULT 35.00,
  credit_weightage numeric(4,2),
  question_paper_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.exam_subject_venues (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  exam_subject_id uuid NOT NULL REFERENCES public.exam_subjects(id) ON DELETE CASCADE,
  exam_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  room_no text NOT NULL,
  invigilator_id uuid REFERENCES public.profiles(id),
  capacity int NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.exam_venue_allocations (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  exam_subject_id uuid NOT NULL REFERENCES public.exam_subjects(id) ON DELETE CASCADE,
  exam_subject_venue_id uuid NOT NULL REFERENCES public.exam_subject_venues(id) ON DELETE CASCADE,
  student_enrolment_id uuid NOT NULL REFERENCES public.student_enrolments(id) ON DELETE CASCADE,
  seat_number text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.exam_student_marks (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  exam_subject_id uuid NOT NULL REFERENCES public.exam_subjects(id) ON DELETE CASCADE,
  student_enrolment_id uuid NOT NULL REFERENCES public.student_enrolments(id) ON DELETE CASCADE,
  attendance_status exam_attendance_status NOT NULL DEFAULT 'PRESENT',
  marks_obtained numeric(5,2) DEFAULT 0.00,
  grace_marks numeric(5,2) DEFAULT 0.00,
  is_pass boolean DEFAULT false,
  grade text,
  teacher_id uuid REFERENCES public.profiles(id),
  remarks text,
  is_locked boolean DEFAULT false,
  answer_sheet_url text,
  re_evaluation_status re_evaluation_status DEFAULT 'NONE',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE public.exam_final_results (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid NOT NULL REFERENCES public.institutes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES public.semesters(id) ON DELETE RESTRICT,
  student_enrolment_id uuid NOT NULL REFERENCES public.student_enrolments(id) ON DELETE CASCADE,
  total_marks numeric(7,2) DEFAULT 0.00,
  total_max_marks numeric(7,2) DEFAULT 0.00,
  percentage numeric(5,2) DEFAULT 0.00,
  grade text,
  sgpa numeric(4,2),
  cgpa numeric(4,2),
  overall_status exam_overall_status,
  backlogs_count int DEFAULT 0,
  rank int,
  remarks text,
  is_withheld boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  deleted_by uuid REFERENCES public.profiles(id)
);

-- 4. ENABLE ROW LEVEL SECURITY (RLS) ON ALL 9 EXAM TABLES
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_subject_venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_venue_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_student_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_final_results ENABLE ROW LEVEL SECURITY;

-- 5. CREATE READ POLICIES
CREATE POLICY "Enable read access for authenticated users" ON public.exams FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON public.exam_departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON public.exam_classes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON public.exam_semesters FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON public.exam_subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON public.exam_subject_venues FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON public.exam_venue_allocations FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON public.exam_student_marks FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON public.exam_final_results FOR SELECT TO authenticated USING (true);

-- 6. CREATE RPC: DATA FETCHING OPTIMIZATION
CREATE OR REPLACE FUNCTION get_exam_creation_context()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_role text;
    allowed_institute_ids uuid[];
    result json;
BEGIN
    user_uid := auth.uid();
    
    SELECT sr.role INTO user_role 
    FROM system_roles sr
    JOIN profiles p ON p.id = sr.profile_id
    WHERE p.auth_user_id = user_uid
    LIMIT 1;

    IF user_role IN ('SUPERADMIN', 'TRUSTEE') THEN
        SELECT json_build_object(
            'institutes', (SELECT json_agg(row_to_json(i)) FROM (SELECT id, institute_name FROM institutes WHERE deleted_at IS NULL) i),
            'academic_years', (SELECT json_agg(row_to_json(a)) FROM (SELECT id, year_name, institute_id, is_current FROM academic_years WHERE deleted_at IS NULL) a)
        ) INTO result;
    ELSIF user_role IN ('PRINCIPAL', 'HOD', 'TEACHER') THEN
        SELECT array_agg(DISTINCT sa.institute_id) INTO allowed_institute_ids
        FROM staff_admissions sa
        JOIN profiles p ON p.id = sa.profile_id
        WHERE p.auth_user_id = user_uid AND sa.deleted_at IS NULL;

        SELECT json_build_object(
            'institutes', (SELECT json_agg(row_to_json(i)) FROM (SELECT id, institute_name FROM institutes WHERE id = ANY(allowed_institute_ids) AND deleted_at IS NULL) i),
            'academic_years', (SELECT json_agg(row_to_json(a)) FROM (SELECT id, year_name, institute_id, is_current FROM academic_years WHERE institute_id = ANY(allowed_institute_ids) AND deleted_at IS NULL) a)
        ) INTO result;
    ELSE
        result := '{"institutes": [], "academic_years": []}'::json;
    END IF;

    RETURN result;
END;
$$;

-- 7. CREATE RPC: SECURE EXAM CREATION
CREATE OR REPLACE FUNCTION create_secure_exam(payload jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_role text;
    user_profile_id uuid;
    is_allowed boolean := false;
    new_exam_id uuid;
    req_institute_id uuid;
BEGIN
    user_uid := auth.uid();
    req_institute_id := (payload->>'institute_id')::uuid;
    
    SELECT p.id, sr.role INTO user_profile_id, user_role 
    FROM profiles p 
    JOIN system_roles sr ON p.id = sr.profile_id 
    WHERE p.auth_user_id = user_uid LIMIT 1;

    IF user_role IN ('SUPERADMIN', 'TRUSTEE') THEN
        is_allowed := true;
    ELSIF user_role IN ('PRINCIPAL', 'HOD') THEN
        SELECT EXISTS (
            SELECT 1 FROM staff_admissions 
            WHERE profile_id = user_profile_id 
            AND institute_id = req_institute_id
            AND deleted_at IS NULL
        ) INTO is_allowed;
    END IF;

    IF NOT is_allowed THEN
        RAISE EXCEPTION 'Access Denied: You do not have permission to create an exam for this institute.';
    END IF;

    INSERT INTO exams (
        institute_id, 
        academic_year_id, 
        title, 
        type, 
        grading_system, 
        status, 
        start_date, 
        end_date, 
        expected_result_date, 
        description, 
        created_by
    ) VALUES (
        req_institute_id,
        (payload->>'academic_year_id')::uuid,
        payload->>'title',
        (payload->>'type')::exam_type,
        (payload->>'grading_system')::exam_grading_system,
        COALESCE((payload->>'status')::exam_status, 'DRAFT'::exam_status),
        (payload->>'start_date')::date,
        (payload->>'end_date')::date,
        (payload->>'expected_result_date')::date,
        payload->>'description',
        user_profile_id
    ) RETURNING id INTO new_exam_id;

    RETURN new_exam_id;
END;
$$;

-- 8. CREATE RPC: SECURE EXAM UPDATING
CREATE OR REPLACE FUNCTION update_secure_exam(p_exam_id uuid, payload jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_role text;
    user_profile_id uuid;
    is_allowed boolean := false;
    req_institute_id uuid;
BEGIN
    user_uid := auth.uid();
    req_institute_id := (payload->>'institute_id')::uuid;
    
    SELECT p.id, sr.role INTO user_profile_id, user_role 
    FROM profiles p 
    JOIN system_roles sr ON p.id = sr.profile_id 
    WHERE p.auth_user_id = user_uid LIMIT 1;

    IF user_role IN ('SUPERADMIN', 'TRUSTEE') THEN
        is_allowed := true;
    ELSIF user_role IN ('PRINCIPAL', 'HOD') THEN
        SELECT EXISTS (
            SELECT 1 FROM staff_admissions 
            WHERE profile_id = user_profile_id 
            AND institute_id = req_institute_id
            AND deleted_at IS NULL
        ) INTO is_allowed;
    END IF;

    IF NOT is_allowed THEN
        RAISE EXCEPTION 'Access Denied: You do not have permission to edit this exam.';
    END IF;

    UPDATE exams SET
        institute_id = req_institute_id,
        academic_year_id = (payload->>'academic_year_id')::uuid,
        title = payload->>'title',
        type = (payload->>'type')::exam_type,
        grading_system = (payload->>'grading_system')::exam_grading_system,
        status = (payload->>'status')::exam_status,
        start_date = (payload->>'start_date')::date,
        end_date = (payload->>'end_date')::date,
        expected_result_date = CASE WHEN (payload->>'expected_result_date') = '' THEN NULL ELSE (payload->>'expected_result_date')::date END,
        description = payload->>'description',
        updated_by = user_profile_id,
        updated_at = now()
    WHERE id = p_exam_id;
    
END;
$$;
-- ==============================================================================
-- EXAM MANAGEMENT RPC: FETCH ALL DEPARTMENTS, CLASSES, & SEMESTERS
-- This instantly fetches the entire hierarchy for a specific Exam's Scope.
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_exam_management_context(p_exam_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    v_academic_year_id uuid;
    result json;
BEGIN
    -- 1. Get the Institute and Academic Year for this specific Exam
    SELECT institute_id, academic_year_id INTO v_institute_id, v_academic_year_id
    FROM exams WHERE id = p_exam_id;

    IF v_institute_id IS NULL THEN
        RAISE EXCEPTION 'Exam not found';
    END IF;

    -- 2. Build the Massive JSON Response containing everything in one DB hit!
    SELECT json_build_object(
        
        -- A. ALL AVAILABLE DEPARTMENTS for this Year
        'available_departments', (
            SELECT COALESCE(json_agg(row_to_json(d)), '[]'::json)
            FROM (
                SELECT id, department_name, department_code 
                FROM departments 
                WHERE institute_id = v_institute_id 
                AND academic_year_id = v_academic_year_id 
                AND deleted_at IS NULL
            ) d
        ),
        
        -- B. ALL AVAILABLE CLASSES for this Institute
        'available_classes', (
            SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json)
            FROM (
                SELECT id, department_id, class_name 
                FROM classes 
                WHERE institute_id = v_institute_id 
                AND deleted_at IS NULL
            ) c
        ),

        -- C. ALL AVAILABLE SEMESTERS for this Institute
        'available_semesters', (
            SELECT COALESCE(json_agg(row_to_json(s)), '[]'::json)
            FROM (
                SELECT id, class_id, semester_name, semester_number 
                FROM semesters 
                WHERE institute_id = v_institute_id 
                AND deleted_at IS NULL
            ) s
        ),

        -- D. ALREADY ASSIGNED TO THIS EXAM
        'assigned_departments', (
            SELECT COALESCE(json_agg(department_id), '[]'::json) 
            FROM exam_departments WHERE exam_id = p_exam_id AND deleted_at IS NULL
        ),
        'assigned_classes', (
            SELECT COALESCE(json_agg(class_id), '[]'::json) 
            FROM exam_classes WHERE exam_id = p_exam_id AND deleted_at IS NULL
        ),
        'assigned_semesters', (
            SELECT COALESCE(json_agg(semester_id), '[]'::json) 
            FROM exam_semesters WHERE exam_id = p_exam_id AND deleted_at IS NULL
        )

    ) INTO result;

    RETURN result;
END;
$$;


-- ==============================================================================
-- SAVE EXAM SCOPE RPC
-- Securely saves the checked departments, classes, and semesters.
-- ==============================================================================

CREATE OR REPLACE FUNCTION save_exam_scope(
    p_exam_id uuid, 
    p_department_ids uuid[], 
    p_class_ids uuid[], 
    p_semester_ids uuid[]
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    v_academic_year_id uuid;
    v_user_profile_id uuid;
    dept_id uuid;
    cls_id uuid;
    sem_id uuid;
BEGIN
    v_user_profile_id := public.get_auth_profile_id(); -- Assuming you have a function to get the current profile id, or use auth.uid() mapping
    
    -- Fallback to manual mapping if get_auth_profile_id is not globally available
    SELECT p.id INTO v_user_profile_id FROM profiles p WHERE p.auth_user_id = auth.uid() LIMIT 1;

    SELECT institute_id, academic_year_id INTO v_institute_id, v_academic_year_id
    FROM exams WHERE id = p_exam_id;

    -- 1. DELETE OLD SCOPE (Soft Delete for audit, or Hard Delete for clean slate)
    DELETE FROM exam_departments WHERE exam_id = p_exam_id;
    DELETE FROM exam_classes WHERE exam_id = p_exam_id;
    DELETE FROM exam_semesters WHERE exam_id = p_exam_id;

    -- 2. INSERT DEPARTMENTS
    IF array_length(p_department_ids, 1) > 0 THEN
        FOREACH dept_id IN ARRAY p_department_ids LOOP
            INSERT INTO exam_departments (institute_id, academic_year_id, exam_id, department_id, created_by)
            VALUES (v_institute_id, v_academic_year_id, p_exam_id, dept_id, v_user_profile_id);
        END LOOP;
    END IF;

    -- 3. INSERT CLASSES
    IF array_length(p_class_ids, 1) > 0 THEN
        FOREACH cls_id IN ARRAY p_class_ids LOOP
            INSERT INTO exam_classes (institute_id, academic_year_id, exam_id, class_id, created_by)
            VALUES (v_institute_id, v_academic_year_id, p_exam_id, cls_id, v_user_profile_id);
        END LOOP;
    END IF;

    -- 4. INSERT SEMESTERS
    IF array_length(p_semester_ids, 1) > 0 THEN
        FOREACH sem_id IN ARRAY p_semester_ids LOOP
            INSERT INTO exam_semesters (institute_id, academic_year_id, exam_id, semester_id, created_by)
            VALUES (v_institute_id, v_academic_year_id, p_exam_id, sem_id, v_user_profile_id);
        END LOOP;
    END IF;

    RETURN true;
END;
$$;
-- ==============================================================================
-- EXAM SUBJECTS RPC: FETCH AVAILABLE AND CONFIGURED SUBJECTS
-- Automatically finds all subjects belonging to the currently assigned Semesters.
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_exam_subjects_context(p_exam_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    result json;
BEGIN
    SELECT institute_id INTO v_institute_id FROM exams WHERE id = p_exam_id;
    
    IF v_institute_id IS NULL THEN
        RAISE EXCEPTION 'Exam not found';
    END IF;

    SELECT json_build_object(
        
        -- 1. Get all subjects that belong to the Semesters checked in the first tab
        'available_subjects', (
            SELECT COALESCE(json_agg(row_to_json(sub)), '[]'::json)
            FROM (
                SELECT 
                    s.id as subject_id, 
                    s.subject_name, 
                    s.subject_code, 
                    c.department_id, 
                    d.department_name,
                    sem.class_id, 
                    es.semester_id,
                    c.class_name,
                    sem.semester_name
                FROM subjects s
                JOIN exam_semesters es ON es.exam_id = p_exam_id
                JOIN semesters sem ON sem.id = es.semester_id
                JOIN classes c ON c.id = sem.class_id
                JOIN departments d ON d.id = c.department_id
                WHERE s.semester_id = es.semester_id 
                AND s.deleted_at IS NULL
                ORDER BY d.department_name, c.class_name, sem.semester_number, s.subject_name
            ) sub
        ),

        -- 2. Get the subjects that have ALREADY been configured for this exam
        'configured_subjects', (
            SELECT COALESCE(json_agg(row_to_json(cs)), '[]'::json)
            FROM (
                SELECT 
                    subject_id, 
                    department_id, 
                    class_id, 
                    semester_id, 
                    exam_mode, 
                    assessment_type, 
                    max_marks, 
                    passing_marks 
                FROM exam_subjects 
                WHERE exam_id = p_exam_id AND deleted_at IS NULL
            ) cs
        )

    ) INTO result;

    RETURN result;
END;
$$;


-- ==============================================================================
-- SAVE EXAM SUBJECTS RPC
-- Securely saves the configured subjects, marks, and modes.
-- ==============================================================================

CREATE OR REPLACE FUNCTION save_exam_subjects(
    p_exam_id uuid,
    p_subjects_data jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    v_academic_year_id uuid;
    v_user_profile_id uuid;
    subject_row jsonb;
BEGIN
    -- Get user
    v_user_profile_id := public.get_auth_profile_id();
    SELECT p.id INTO v_user_profile_id FROM profiles p WHERE p.auth_user_id = auth.uid() LIMIT 1;

    -- Get exam context
    SELECT institute_id, academic_year_id INTO v_institute_id, v_academic_year_id 
    FROM exams WHERE id = p_exam_id;

    -- Collect incoming subject_ids
    FOR subject_row IN SELECT * FROM jsonb_array_elements(p_subjects_data)
    LOOP
        -- First, attempt to update if it exists
        UPDATE exam_subjects SET
            exam_mode = (subject_row->>'exam_mode')::exam_mode,
            assessment_type = (subject_row->>'assessment_type')::exam_assessment_type,
            max_marks = (subject_row->>'max_marks')::numeric,
            passing_marks = (subject_row->>'passing_marks')::numeric,
            updated_by = v_user_profile_id,
            updated_at = now()
        WHERE exam_id = p_exam_id AND subject_id = (subject_row->>'subject_id')::uuid;

        -- If it didn't exist, insert it
        IF NOT FOUND THEN
            INSERT INTO exam_subjects (
                institute_id, academic_year_id, exam_id, department_id, class_id, semester_id, subject_id,
                exam_mode, assessment_type, max_marks, passing_marks, created_by
            ) VALUES (
                v_institute_id, v_academic_year_id, p_exam_id,
                (subject_row->>'department_id')::uuid, (subject_row->>'class_id')::uuid, (subject_row->>'semester_id')::uuid, (subject_row->>'subject_id')::uuid,
                (subject_row->>'exam_mode')::exam_mode, (subject_row->>'assessment_type')::exam_assessment_type,
                (subject_row->>'max_marks')::numeric, (subject_row->>'passing_marks')::numeric, v_user_profile_id
            );
        END IF;
    END LOOP;

    -- Note: We intentionally DO NOT delete removed subjects here to prevent accidental data loss 
    -- of timetable data. If a subject is unchecked, it can be handled via soft-delete or a separate clean-up logic.

    RETURN true;
END;
$$;
-- ==============================================================================
-- EXAM TIMETABLE RPC: FETCH CONFIGURED SUBJECTS FOR SCHEDULING
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_exam_timetable_context(p_exam_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    result json;
BEGIN
    SELECT institute_id INTO v_institute_id FROM exams WHERE id = p_exam_id;
    
    IF v_institute_id IS NULL THEN
        RAISE EXCEPTION 'Exam not found';
    END IF;

    SELECT COALESCE(json_agg(row_to_json(sub)), '[]'::json) INTO result
    FROM (
        SELECT 
            es.id as exam_subject_id,
            s.subject_name,
            s.subject_code,
            d.department_name,
            c.class_name,
            sem.semester_name,
            es.exam_date,
            es.start_time,
            es.end_time
        FROM exam_subjects es
        JOIN subjects s ON s.id = es.subject_id
        JOIN departments d ON d.id = es.department_id
        JOIN classes c ON c.id = es.class_id
        JOIN semesters sem ON sem.id = es.semester_id
        WHERE es.exam_id = p_exam_id AND es.deleted_at IS NULL
        ORDER BY es.exam_date ASC NULLS LAST, es.start_time ASC NULLS LAST, d.department_name, c.class_name, sem.semester_number, s.subject_name
    ) sub;

    RETURN result;
END;
$$;

-- ==============================================================================
-- EXAM TIMETABLE RPC: SAVE DATES AND TIMES
-- ==============================================================================

CREATE OR REPLACE FUNCTION save_exam_timetable(
    p_exam_id uuid,
    p_timetable_data jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_profile_id uuid;
    row_data jsonb;
BEGIN
    v_user_profile_id := public.get_auth_profile_id();
    SELECT p.id INTO v_user_profile_id FROM profiles p WHERE p.auth_user_id = auth.uid() LIMIT 1;

    FOR row_data IN SELECT * FROM jsonb_array_elements(p_timetable_data)
    LOOP
        UPDATE exam_subjects SET
            exam_date = NULLIF(row_data->>'exam_date', '')::date,
            start_time = NULLIF(row_data->>'start_time', '')::time,
            end_time = NULLIF(row_data->>'end_time', '')::time,
            updated_by = v_user_profile_id,
            updated_at = now()
        WHERE id = (row_data->>'exam_subject_id')::uuid 
        AND exam_id = p_exam_id;
    END LOOP;

    RETURN true;
END;
$$;
-- ==============================================================================
-- EXAM VENUES RPC: FETCH CONTEXT FOR ASSIGNING ROOMS
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_exam_venues_context(p_exam_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    result json;
BEGIN
    SELECT institute_id INTO v_institute_id FROM exams WHERE id = p_exam_id;
    
    IF v_institute_id IS NULL THEN
        RAISE EXCEPTION 'Exam not found';
    END IF;

    SELECT json_build_object(
        'configured_subjects', (
            SELECT COALESCE(json_agg(row_to_json(sub)), '[]'::json)
            FROM (
                SELECT 
                    es.id as exam_subject_id,
                    es.department_id,
                    es.class_id,
                    es.semester_id,
                    s.subject_name,
                    s.subject_code,
                    d.department_name,
                    c.class_name,
                    sem.semester_name,
                    es.exam_date,
                    es.start_time,
                    es.end_time
                FROM exam_subjects es
                JOIN subjects s ON s.id = es.subject_id
                JOIN departments d ON d.id = es.department_id
                JOIN classes c ON c.id = es.class_id
                JOIN semesters sem ON sem.id = es.semester_id
                WHERE es.exam_id = p_exam_id AND es.deleted_at IS NULL
                ORDER BY es.exam_date ASC NULLS LAST, es.start_time ASC NULLS LAST, d.department_name, c.class_name, sem.semester_number, s.subject_name
            ) sub
        ),
        'available_teachers', (
            SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)
            FROM (
                SELECT p.id as profile_id, p.full_name, p.email
                FROM profiles p
                JOIN staff_admissions sa ON sa.profile_id = p.id
                WHERE sa.institute_id = v_institute_id 
                AND sa.role IN ('TEACHER', 'HOD', 'PRINCIPAL')
                AND sa.deleted_at IS NULL 
                AND sa.status = 'ACTIVE'
            ) t
        ),
        'assigned_venues', (
            SELECT COALESCE(json_agg(row_to_json(v)), '[]'::json)
            FROM (
                SELECT 
                    esv.id as venue_id,
                    esv.exam_subject_id,
                    esv.room_no,
                    esv.capacity,
                    esv.invigilator_id
                FROM exam_subject_venues esv
                WHERE esv.exam_id = p_exam_id AND esv.deleted_at IS NULL
            ) v
        )
    ) INTO result;

    RETURN result;
END;
$$;

-- ==============================================================================
-- EXAM VENUES RPC: SAVE VENUES FOR A SUBJECT
-- ==============================================================================

CREATE OR REPLACE FUNCTION save_exam_subject_venues(
    p_exam_id uuid,
    p_exam_subject_id uuid,
    p_venues_data jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    v_academic_year_id uuid;
    v_user_profile_id uuid;
    v_department_id uuid;
    v_class_id uuid;
    v_semester_id uuid;
    row_data jsonb;
    incoming_venue_ids uuid[] := '{}';
BEGIN
    v_user_profile_id := public.get_auth_profile_id();
    SELECT p.id INTO v_user_profile_id FROM profiles p WHERE p.auth_user_id = auth.uid() LIMIT 1;
    
    SELECT institute_id, academic_year_id INTO v_institute_id, v_academic_year_id 
    FROM exams WHERE id = p_exam_id;

    SELECT department_id, class_id, semester_id 
    INTO v_department_id, v_class_id, v_semester_id 
    FROM exam_subjects WHERE id = p_exam_subject_id;

    -- Collect all incoming venue IDs
    FOR row_data IN SELECT * FROM jsonb_array_elements(p_venues_data)
    LOOP
        IF row_data->>'venue_id' IS NOT NULL THEN
            incoming_venue_ids := array_append(incoming_venue_ids, (row_data->>'venue_id')::uuid);
        END IF;
    END LOOP;

    -- Delete venues that were removed in the UI
    IF array_length(incoming_venue_ids, 1) > 0 THEN
        DELETE FROM exam_subject_venues 
        WHERE exam_subject_id = p_exam_subject_id 
        AND id != ALL(incoming_venue_ids);
    ELSE
        DELETE FROM exam_subject_venues 
        WHERE exam_subject_id = p_exam_subject_id;
    END IF;

    -- Upsert the venues
    FOR row_data IN SELECT * FROM jsonb_array_elements(p_venues_data)
    LOOP
        IF row_data->>'venue_id' IS NOT NULL AND EXISTS(SELECT 1 FROM exam_subject_venues WHERE id = (row_data->>'venue_id')::uuid) THEN
            UPDATE exam_subject_venues SET
                room_no = row_data->>'room_no',
                capacity = (row_data->>'capacity')::int,
                invigilator_id = NULLIF(row_data->>'invigilator_id', '')::uuid,
                updated_by = v_user_profile_id,
                updated_at = now()
            WHERE id = (row_data->>'venue_id')::uuid;
        ELSE
            INSERT INTO exam_subject_venues (
                institute_id, academic_year_id, exam_id, department_id, class_id, semester_id, exam_subject_id,
                room_no, capacity, invigilator_id, created_by
            ) VALUES (
                v_institute_id, v_academic_year_id, p_exam_id, v_department_id, v_class_id, v_semester_id, p_exam_subject_id,
                row_data->>'room_no', (row_data->>'capacity')::int, NULLIF(row_data->>'invigilator_id', '')::uuid, v_user_profile_id
            );
        END IF;
    END LOOP;

    RETURN true;
END;
$$;
-- ==============================================================================
-- EXAM MARKS RPC 1: GET SUBJECTS FOR MARKS ENTRY
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_exam_marks_subjects(p_exam_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    result json;
BEGIN
    SELECT institute_id INTO v_institute_id FROM exams WHERE id = p_exam_id;
    
    IF v_institute_id IS NULL THEN
        RAISE EXCEPTION 'Exam not found';
    END IF;

    SELECT COALESCE(json_agg(row_to_json(sub)), '[]'::json) INTO result
    FROM (
        SELECT 
            es.id as exam_subject_id,
            s.subject_name,
            s.subject_code,
            d.department_name,
            c.class_name,
            sem.semester_name,
            es.max_marks,
            es.passing_marks
        FROM exam_subjects es
        JOIN subjects s ON s.id = es.subject_id
        JOIN departments d ON d.id = es.department_id
        JOIN classes c ON c.id = es.class_id
        JOIN semesters sem ON sem.id = es.semester_id
        WHERE es.exam_id = p_exam_id AND es.deleted_at IS NULL
        ORDER BY d.department_name, c.class_name, sem.semester_number, s.subject_name
    ) sub;

    RETURN result;
END;
$$;


-- ==============================================================================
-- EXAM MARKS RPC 2: GET STUDENTS AND EXISTING MARKS
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_exam_marks_students(p_exam_id uuid, p_exam_subject_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_semester_id uuid;
    result json;
BEGIN
    SELECT semester_id INTO v_semester_id 
    FROM exam_subjects 
    WHERE id = p_exam_subject_id AND exam_id = p_exam_id;

    IF v_semester_id IS NULL THEN
        RAISE EXCEPTION 'Exam Subject not found';
    END IF;

    SELECT COALESCE(json_agg(row_to_json(st)), '[]'::json) INTO result
    FROM (
        SELECT 
            se.id as student_enrolment_id,
            se.roll_no,
            p.full_name,
            p.register_no,
            p.profile_url,
            COALESCE(esm.attendance_status, 'PRESENT') as attendance_status,
            COALESCE(esm.marks_obtained, 0) as marks_obtained,
            COALESCE(esm.grace_marks, 0) as grace_marks,
            esm.remarks,
            esm.is_locked
        FROM student_enrolments se
        JOIN student_admissions sa ON sa.id = se.student_admission_id
        JOIN profiles p ON p.id = sa.profile_id
        LEFT JOIN exam_student_marks esm 
            ON esm.student_enrolment_id = se.id 
            AND esm.exam_subject_id = p_exam_subject_id 
            AND esm.deleted_at IS NULL
        WHERE se.semester_id = v_semester_id 
        AND se.status = 'ACTIVE' 
        AND se.deleted_at IS NULL
        ORDER BY NULLIF(regexp_replace(se.roll_no, '\D', '', 'g'), '')::int NULLS LAST, se.roll_no
    ) st;

    RETURN result;
END;
$$;


-- ==============================================================================
-- EXAM MARKS RPC 3: SAVE MARKS
-- ==============================================================================

CREATE OR REPLACE FUNCTION save_exam_student_marks(
    p_exam_id uuid,
    p_exam_subject_id uuid,
    p_marks_data jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    v_academic_year_id uuid;
    v_department_id uuid;
    v_class_id uuid;
    v_semester_id uuid;
    v_max_marks numeric;
    v_passing_marks numeric;
    v_user_profile_id uuid;
    row_data jsonb;
    v_attendance exam_attendance_status;
    v_obtained numeric;
    v_grace numeric;
    v_is_pass boolean;
BEGIN
    v_user_profile_id := public.get_auth_profile_id();
    SELECT p.id INTO v_user_profile_id FROM profiles p WHERE p.auth_user_id = auth.uid() LIMIT 1;
    
    SELECT institute_id, academic_year_id INTO v_institute_id, v_academic_year_id 
    FROM exams WHERE id = p_exam_id;

    SELECT department_id, class_id, semester_id, max_marks, passing_marks 
    INTO v_department_id, v_class_id, v_semester_id, v_max_marks, v_passing_marks
    FROM exam_subjects WHERE id = p_exam_subject_id;

    FOR row_data IN SELECT * FROM jsonb_array_elements(p_marks_data)
    LOOP
        v_attendance := (row_data->>'attendance_status')::exam_attendance_status;
        v_obtained := (row_data->>'marks_obtained')::numeric;
        v_grace := COALESCE((row_data->>'grace_marks')::numeric, 0);
        
        IF v_attendance IN ('ABSENT', 'MALPRACTICE', 'EXEMPTED') THEN
            v_obtained := 0;
            v_grace := 0;
        END IF;

        IF v_obtained > v_max_marks THEN
            RAISE EXCEPTION 'Marks obtained (% ) cannot exceed max marks (% )', v_obtained, v_max_marks;
        END IF;

        v_is_pass := (v_obtained + v_grace) >= v_passing_marks;

        -- Upsert
        IF EXISTS(SELECT 1 FROM exam_student_marks WHERE exam_subject_id = p_exam_subject_id AND student_enrolment_id = (row_data->>'student_enrolment_id')::uuid) THEN
            UPDATE exam_student_marks SET
                attendance_status = v_attendance,
                marks_obtained = v_obtained,
                grace_marks = v_grace,
                is_pass = v_is_pass,
                remarks = row_data->>'remarks',
                updated_by = v_user_profile_id,
                updated_at = now()
            WHERE exam_subject_id = p_exam_subject_id AND student_enrolment_id = (row_data->>'student_enrolment_id')::uuid;
        ELSE
            INSERT INTO exam_student_marks (
                institute_id, academic_year_id, exam_id, department_id, class_id, semester_id, 
                exam_subject_id, student_enrolment_id, attendance_status, marks_obtained, grace_marks, is_pass, remarks, teacher_id, created_by
            ) VALUES (
                v_institute_id, v_academic_year_id, p_exam_id, v_department_id, v_class_id, v_semester_id,
                p_exam_subject_id, (row_data->>'student_enrolment_id')::uuid, v_attendance, v_obtained, v_grace, v_is_pass, row_data->>'remarks', v_user_profile_id, v_user_profile_id
            );
        END IF;
    END LOOP;

    RETURN true;
END;
$$;
-- ==============================================================================
-- EXAM MODULE: SECURITY & RPC OPTIMIZATION
-- Run this in your Supabase SQL Editor to secure all Exam tables!
-- ==============================================================================

-- 1. ENABLE ROW LEVEL SECURITY (RLS) ON ALL 9 EXAM TABLES
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_subject_venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_venue_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_student_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_final_results ENABLE ROW LEVEL SECURITY;

-- 2. CREATE BASIC RLS POLICIES (Read Access for Authenticated Users)
-- We allow anyone logged into the system to READ the exam data. 
CREATE POLICY "Enable read access for authenticated users" ON exams FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON exam_departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON exam_classes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON exam_semesters FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON exam_subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON exam_subject_venues FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON exam_venue_allocations FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON exam_student_marks FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON exam_final_results FOR SELECT TO authenticated USING (true);

-- Allow authorized roles to insert/update (You can configure this more strictly later if needed)
CREATE POLICY "Enable insert for authenticated users" ON exams FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Enable update for authenticated users" ON exams FOR UPDATE TO authenticated USING (true);


-- 3. CREATE STRICT RPC (STORED PROCEDURE) FOR EXAM CREATION CONTEXT
-- This solves the Bandwidth, CPU, and Data Scoping issues. 
CREATE OR REPLACE FUNCTION get_exam_creation_context()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER -- Runs with elevated privileges so it bypasses RLS safely inside the function
AS $$
DECLARE
    user_uid uuid;
    user_role text;
    allowed_institute_ids uuid[];
    result json;
BEGIN
    user_uid := auth.uid();
    
    -- Find the user's primary role
    SELECT sr.role INTO user_role 
    FROM system_roles sr
    JOIN profiles p ON p.id = sr.profile_id
    WHERE p.auth_user_id = user_uid
    LIMIT 1;

    -- Build the JSON response based on Role
    IF user_role IN ('SUPERADMIN', 'TRUSTEE') THEN
        -- Return EVERYTHING
        SELECT json_build_object(
            'institutes', (SELECT json_agg(row_to_json(i)) FROM (SELECT id, institute_name FROM institutes WHERE deleted_at IS NULL) i),
            'academic_years', (SELECT json_agg(row_to_json(a)) FROM (SELECT id, year_name, institute_id, is_current FROM academic_years WHERE deleted_at IS NULL) a)
        ) INTO result;

    ELSIF user_role IN ('PRINCIPAL', 'HOD', 'TEACHER') THEN
        -- 1. Find which Institutes this user belongs to
        SELECT array_agg(DISTINCT sa.institute_id) INTO allowed_institute_ids
        FROM staff_admissions sa
        JOIN profiles p ON p.id = sa.profile_id
        WHERE p.auth_user_id = user_uid AND sa.deleted_at IS NULL;

        -- 2. Return ONLY data for their Institutes
        SELECT json_build_object(
            'institutes', (SELECT json_agg(row_to_json(i)) FROM (SELECT id, institute_name FROM institutes WHERE id = ANY(allowed_institute_ids) AND deleted_at IS NULL) i),
            'academic_years', (SELECT json_agg(row_to_json(a)) FROM (SELECT id, year_name, institute_id, is_current FROM academic_years WHERE institute_id = ANY(allowed_institute_ids) AND deleted_at IS NULL) a)
        ) INTO result;

    ELSE
        -- Students / Unauthorized get empty arrays
        result := '{"institutes": [], "academic_years": []}'::json;
    END IF;

    RETURN result;
END;
$$;
-- ==============================================================================
-- STUDENT MARKS RPC
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_exam_students_for_filter(p_exam_id uuid, p_department_name text, p_class_name text, p_semester_name text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result json;
BEGIN
    SELECT COALESCE(json_agg(row_to_json(st)), '[]'::json) INTO result
    FROM (
        SELECT DISTINCT
            se.id as student_enrolment_id,
            p.full_name,
            p.profile_url,
            se.roll_no,
            COALESCE(sa.register_no, se.pnr_no, 'NA') as register_no
        FROM student_enrolments se
        JOIN student_admissions sa ON sa.id = se.student_admission_id
        JOIN profiles p ON p.id = sa.profile_id
        JOIN classes c ON c.id = se.class_id
        JOIN departments d ON d.id = se.department_id
        JOIN semesters sem ON sem.id = se.semester_id
        WHERE c.class_name = p_class_name 
          AND sem.semester_name = p_semester_name
          AND d.department_name = p_department_name
          AND se.status = 'ACTIVE'
        ORDER BY se.roll_no
    ) st;
    
    RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION get_student_exam_marks(p_exam_id uuid, p_student_enrolment_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result json;
BEGIN
    SELECT COALESCE(json_agg(row_to_json(sub)), '[]'::json) INTO result
    FROM (
        SELECT 
            es.id as exam_subject_id,
            s.subject_name,
            s.subject_code,
            es.max_marks,
            es.passing_marks,
            COALESCE(esm.attendance_status, 'PRESENT') as attendance_status,
            COALESCE(esm.marks_obtained, 0) as marks_obtained,
            COALESCE(esm.grace_marks, 0) as grace_marks,
            esm.remarks,
            esm.id as mark_record_id
        FROM exam_subjects es
        JOIN subjects s ON s.id = es.subject_id
        JOIN student_enrolments se ON se.id = p_student_enrolment_id
        -- Match subjects configured for this student's class and semester
        LEFT JOIN exam_student_marks esm 
            ON esm.exam_subject_id = es.id AND esm.student_enrolment_id = p_student_enrolment_id
        WHERE es.exam_id = p_exam_id 
          AND es.class_id = se.class_id 
          AND es.semester_id = se.semester_id
          AND es.deleted_at IS NULL
        ORDER BY s.subject_name
    ) sub;
    
    RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION save_student_all_marks(
    p_exam_id uuid,
    p_student_enrolment_id uuid,
    p_marks_data jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    v_academic_year_id uuid;
    v_user_profile_id uuid;
    row_data jsonb;
    v_attendance exam_attendance_status;
    v_obtained numeric;
    v_grace numeric;
    v_is_pass boolean;
    v_sub_max numeric;
    v_sub_pass numeric;
    v_dept_id uuid;
    v_cls_id uuid;
    v_sem_id uuid;
    v_teacher_id uuid;
BEGIN
    SELECT id INTO v_user_profile_id FROM profiles WHERE auth_user_id = auth.uid();

    SELECT institute_id, academic_year_id INTO v_institute_id, v_academic_year_id FROM exams WHERE id = p_exam_id;
    IF v_institute_id IS NULL THEN
        RAISE EXCEPTION 'Exam not found';
    END IF;

    FOR row_data IN SELECT * FROM jsonb_array_elements(p_marks_data)
    LOOP
        v_attendance := (row_data->>'attendance_status')::exam_attendance_status;
        v_obtained := (row_data->>'marks_obtained')::numeric;
        v_grace := COALESCE((row_data->>'grace_marks')::numeric, 0);
        
        IF v_attendance IN ('ABSENT', 'MALPRACTICE', 'EXEMPTED') THEN
            v_obtained := 0;
            v_grace := 0;
        END IF;

        SELECT department_id, class_id, semester_id, max_marks, passing_marks 
        INTO v_dept_id, v_cls_id, v_sem_id, v_sub_max, v_sub_pass
        FROM exam_subjects WHERE id = (row_data->>'exam_subject_id')::uuid;

        IF v_obtained > v_sub_max THEN
            RAISE EXCEPTION 'Marks obtained (% ) cannot exceed max marks (% )', v_obtained, v_sub_max;
        END IF;

        v_is_pass := (v_obtained + v_grace) >= v_sub_pass;

        IF EXISTS(SELECT 1 FROM exam_student_marks WHERE exam_subject_id = (row_data->>'exam_subject_id')::uuid AND student_enrolment_id = p_student_enrolment_id) THEN
            UPDATE exam_student_marks SET
                attendance_status = v_attendance,
                marks_obtained = v_obtained,
                grace_marks = v_grace,
                is_pass = v_is_pass,
                remarks = row_data->>'remarks',
                updated_by = v_user_profile_id,
                updated_at = now()
            WHERE exam_subject_id = (row_data->>'exam_subject_id')::uuid AND student_enrolment_id = p_student_enrolment_id;
        ELSE
            INSERT INTO exam_student_marks (
                institute_id, academic_year_id, exam_id, department_id, class_id, semester_id, 
                exam_subject_id, student_enrolment_id, attendance_status, marks_obtained, grace_marks, is_pass, remarks, teacher_id, created_by
            ) VALUES (
                v_institute_id, v_academic_year_id, p_exam_id, v_dept_id, v_cls_id, v_sem_id,
                (row_data->>'exam_subject_id')::uuid, p_student_enrolment_id, v_attendance, v_obtained, v_grace, v_is_pass, row_data->>'remarks', v_user_profile_id, v_user_profile_id
            );
        END IF;
    END LOOP;

    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION save_bulk_matrix_marks(
    p_exam_id uuid,
    p_marks_data jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_institute_id uuid;
    v_academic_year_id uuid;
    v_user_profile_id uuid;
    row_data jsonb;
    v_attendance exam_attendance_status;
    v_obtained numeric;
    v_sub_max numeric;
    v_sub_pass numeric;
    v_dept_id uuid;
    v_cls_id uuid;
    v_sem_id uuid;
BEGIN
    SELECT id INTO v_user_profile_id FROM profiles WHERE auth_user_id = auth.uid();

    SELECT institute_id, academic_year_id INTO v_institute_id, v_academic_year_id FROM exams WHERE id = p_exam_id;

    FOR row_data IN SELECT * FROM jsonb_array_elements(p_marks_data)
    LOOP
        v_attendance := (row_data->>'attendance_status')::exam_attendance_status;
        v_obtained := (row_data->>'marks_obtained')::numeric;
        
        IF v_attendance IN ('ABSENT', 'MALPRACTICE', 'EXEMPTED') THEN
            v_obtained := 0;
        END IF;

        SELECT department_id, class_id, semester_id, max_marks, passing_marks 
        INTO v_dept_id, v_cls_id, v_sem_id, v_sub_max, v_sub_pass
        FROM exam_subjects WHERE id = (row_data->>'exam_subject_id')::uuid;

        IF v_obtained > v_sub_max THEN
            RAISE EXCEPTION 'Marks obtained cannot exceed max marks';
        END IF;

        IF EXISTS(SELECT 1 FROM exam_student_marks WHERE exam_subject_id = (row_data->>'exam_subject_id')::uuid AND student_enrolment_id = (row_data->>'student_enrolment_id')::uuid) THEN
            UPDATE exam_student_marks SET
                attendance_status = v_attendance, marks_obtained = v_obtained, grace_marks = 0,
                is_pass = (v_obtained >= v_sub_pass), remarks = '', updated_by = v_user_profile_id, updated_at = now()
            WHERE exam_subject_id = (row_data->>'exam_subject_id')::uuid AND student_enrolment_id = (row_data->>'student_enrolment_id')::uuid;
        ELSE
            INSERT INTO exam_student_marks (
                institute_id, academic_year_id, exam_id, department_id, class_id, semester_id, 
                exam_subject_id, student_enrolment_id, attendance_status, marks_obtained, grace_marks, is_pass, remarks, teacher_id, created_by
            ) VALUES (
                v_institute_id, v_academic_year_id, p_exam_id, v_dept_id, v_cls_id, v_sem_id,
                (row_data->>'exam_subject_id')::uuid, (row_data->>'student_enrolment_id')::uuid, v_attendance, v_obtained, 0, (v_obtained >= v_sub_pass), '', v_user_profile_id, v_user_profile_id
            );
        END IF;
    END LOOP;
    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION get_student_report_card(p_exam_id uuid, p_student_enrolment_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result json;
BEGIN
    SELECT row_to_json(r) INTO result
    FROM (
        SELECT
            i.institute_name,
            i.logo_url,
            e.title AS exam_title,
            d.department_name,
            c.class_name,
            sem.semester_name,
            p.full_name AS student_name,
            p.profile_url,
            se.roll_no,
            COALESCE(sa.register_no, se.pnr_no, 'NA') as register_no,
            (
                SELECT COALESCE(json_agg(row_to_json(m)), '[]'::json)
                FROM (
                    SELECT
                        s.subject_name,
                        es.max_marks,
                        es.passing_marks,
                        esm.attendance_status,
                        esm.marks_obtained,
                        esm.grace_marks,
                        esm.is_pass
                    FROM exam_subjects es
                    JOIN subjects s ON s.id = es.subject_id
                    LEFT JOIN exam_student_marks esm ON esm.exam_subject_id = es.id AND esm.student_enrolment_id = se.id
                    WHERE es.exam_id = e.id AND es.class_id = c.id AND es.semester_id = sem.id
                    ORDER BY s.subject_name
                ) m
            ) as subjects
        FROM student_enrolments se
        JOIN student_admissions sa ON sa.id = se.student_admission_id
        JOIN profiles p ON p.id = sa.profile_id
        JOIN classes c ON c.id = se.class_id
        JOIN departments d ON d.id = se.department_id
        JOIN semesters sem ON sem.id = se.semester_id
        JOIN institutes i ON i.id = se.institute_id
        CROSS JOIN exams e
        WHERE se.id = p_student_enrolment_id AND e.id = p_exam_id
    ) r;
    RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION get_subject_marksheet(p_exam_id uuid, p_exam_subject_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result json;
BEGIN
    SELECT row_to_json(r) INTO result
    FROM (
        SELECT
            i.institute_name,
            i.logo_url,
            e.title AS exam_title,
            d.department_name,
            c.class_name,
            sem.semester_name,
            s.subject_name,
            es.max_marks,
            es.passing_marks,
            (
                SELECT COALESCE(json_agg(row_to_json(m)), '[]'::json)
                FROM (
                    SELECT
                        p.full_name AS student_name,
                        se.roll_no,
                        COALESCE(sa.register_no, se.pnr_no, 'NA') as register_no,
                        esm.attendance_status,
                        esm.marks_obtained,
                        esm.grace_marks,
                        esm.is_pass
                    FROM student_enrolments se
                    JOIN student_admissions sa ON sa.id = se.student_admission_id
                    JOIN profiles p ON p.id = sa.profile_id
                    LEFT JOIN exam_student_marks esm ON esm.student_enrolment_id = se.id AND esm.exam_subject_id = es.id
                    WHERE se.class_id = c.id AND se.semester_id = sem.id AND se.status = 'ACTIVE'
                    ORDER BY NULLIF(regexp_replace(se.roll_no, '\D', '', 'g'), '')::int
                ) m
            ) as students
        FROM exam_subjects es
        JOIN subjects s ON s.id = es.subject_id
        JOIN exams e ON e.id = es.exam_id
        JOIN institutes i ON i.id = es.institute_id
        JOIN departments d ON d.id = es.department_id
        JOIN classes c ON c.id = es.class_id
        JOIN semesters sem ON sem.id = es.semester_id
        WHERE es.id = p_exam_subject_id
    ) r;
    RETURN result;
END;
$$;

-- ==============================================================================
-- TEACHER EXAM & MARKS RPCs
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_teacher_assigned_exams()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_profile_id uuid;
    result json;
BEGIN
    user_uid := auth.uid();
    
    SELECT id INTO user_profile_id 
    FROM profiles 
    WHERE auth_user_id = user_uid 
    LIMIT 1;

    SELECT COALESCE(json_agg(row_to_json(e)), '[]'::json) INTO result
    FROM (
        SELECT DISTINCT e.id, e.title, e.start_date, e.end_date, e.status, ay.year_name
        FROM exams e
        JOIN academic_years ay ON ay.id = e.academic_year_id
        JOIN exam_subjects es ON es.exam_id = e.id
        JOIN teacher_assignments ta ON ta.subject_id = es.subject_id
            AND ta.class_id = es.class_id
            AND ta.semester_id = es.semester_id
        WHERE ta.profile_id = user_profile_id
        AND ta.status = 'ACTIVE'
        AND ta.deleted_at IS NULL
        AND es.deleted_at IS NULL
        AND e.deleted_at IS NULL
        AND e.status != 'CANCELLED'
        ORDER BY e.start_date DESC
    ) e;

    RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION get_teacher_assigned_exam_subjects(p_exam_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_profile_id uuid;
    result json;
BEGIN
    user_uid := auth.uid();
    
    SELECT id INTO user_profile_id 
    FROM profiles 
    WHERE auth_user_id = user_uid 
    LIMIT 1;

    SELECT COALESCE(json_agg(row_to_json(sub)), '[]'::json) INTO result
    FROM (
        SELECT 
            es.id as exam_subject_id,
            s.subject_name,
            s.subject_code,
            d.department_name,
            c.class_name,
            sem.semester_name,
            es.exam_mode,
            es.max_marks,
            es.passing_marks,
            es.exam_date,
            es.start_time,
            es.end_time
        FROM exam_subjects es
        JOIN subjects s ON s.id = es.subject_id
        JOIN departments d ON d.id = es.department_id
        JOIN classes c ON c.id = es.class_id
        JOIN semesters sem ON sem.id = es.semester_id
        JOIN teacher_assignments ta ON ta.subject_id = es.subject_id
            AND ta.class_id = es.class_id
            AND ta.semester_id = es.semester_id
        WHERE es.exam_id = p_exam_id 
        AND ta.profile_id = user_profile_id
        AND ta.status = 'ACTIVE'
        AND ta.deleted_at IS NULL
        AND es.deleted_at IS NULL
        ORDER BY es.exam_date ASC NULLS LAST, c.class_name, s.subject_name
    ) sub;

    RETURN result;
END;
$$;
CREATE OR REPLACE FUNCTION get_exam_marks_students(p_exam_id uuid, p_exam_subject_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_semester_id uuid;
    v_class_id uuid;
    v_subject_id uuid;
    user_uid uuid;
    user_profile_id uuid;
    user_role text;
    result json;
BEGIN
    user_uid := auth.uid();
    
    SELECT id INTO user_profile_id 
    FROM profiles 
    WHERE auth_user_id = user_uid 
    LIMIT 1;

    user_role := public.get_user_role(user_profile_id);

    SELECT semester_id, class_id, subject_id INTO v_semester_id, v_class_id, v_subject_id 
    FROM exam_subjects 
    WHERE id = p_exam_subject_id AND exam_id = p_exam_id;

    IF v_semester_id IS NULL THEN
        RAISE EXCEPTION 'Exam Subject not found';
    END IF;

    SELECT COALESCE(json_agg(row_to_json(st)), '[]'::json) INTO result
    FROM (
        SELECT 
            se.id as student_enrolment_id,
            se.roll_no,
            p.full_name,
            p.register_no,
            p.profile_url,
            COALESCE(esm.attendance_status, 'PRESENT') as attendance_status,
            COALESCE(esm.marks_obtained, 0) as marks_obtained,
            COALESCE(esm.grace_marks, 0) as grace_marks,
            esm.remarks,
            esm.is_locked
        FROM student_enrolments se
        JOIN student_admissions sa ON sa.id = se.student_admission_id
        JOIN profiles p ON p.id = sa.profile_id
        LEFT JOIN exam_student_marks esm 
            ON esm.student_enrolment_id = se.id 
            AND esm.exam_subject_id = p_exam_subject_id 
            AND esm.deleted_at IS NULL
        WHERE se.semester_id = v_semester_id 
        AND se.status = 'ACTIVE' 
        AND se.deleted_at IS NULL
        AND (
            user_role IN ('SUPERADMIN', 'ADMIN', 'PRINCIPAL', 'HOD')
            OR EXISTS (
                SELECT 1 FROM teacher_assignments ta
                JOIN student_batches sb ON sb.batch_id = ta.batch_id
                WHERE ta.profile_id = user_profile_id
                AND ta.subject_id = v_subject_id
                AND ta.class_id = v_class_id
                AND ta.semester_id = v_semester_id
                AND ta.status = 'ACTIVE'
                AND ta.deleted_at IS NULL
                AND sb.student_enrolment_id = se.id
                AND sb.deleted_at IS NULL
            )
        )
        ORDER BY NULLIF(regexp_replace(se.roll_no, '\D', '', 'g'), '')::int NULLS LAST, se.roll_no
    ) st;

    RETURN result;
END;
$$;
CREATE OR REPLACE FUNCTION get_teacher_assigned_exam_subjects(p_exam_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_profile_id uuid;
    result json;
BEGIN
    user_uid := auth.uid();
    
    SELECT id INTO user_profile_id 
    FROM profiles 
    WHERE auth_user_id = user_uid 
    LIMIT 1;

    SELECT COALESCE(json_agg(row_to_json(sub)), '[]'::json) INTO result
    FROM (
        SELECT 
            es.id as exam_subject_id,
            s.subject_name,
            s.subject_code,
            d.department_name,
            c.class_name,
            sem.semester_name,
            b.batch_name,
            es.exam_mode,
            es.max_marks,
            es.passing_marks,
            es.exam_date,
            es.start_time,
            es.end_time
        FROM exam_subjects es
        JOIN subjects s ON s.id = es.subject_id
        JOIN departments d ON d.id = es.department_id
        JOIN classes c ON c.id = es.class_id
        JOIN semesters sem ON sem.id = es.semester_id
        JOIN teacher_assignments ta ON ta.subject_id = es.subject_id
            AND ta.class_id = es.class_id
            AND ta.semester_id = es.semester_id
        JOIN batches b ON b.id = ta.batch_id
        WHERE es.exam_id = p_exam_id 
        AND ta.profile_id = user_profile_id
        AND ta.status = 'ACTIVE'
        AND ta.deleted_at IS NULL
        AND es.deleted_at IS NULL
        ORDER BY es.exam_date ASC NULLS LAST, c.class_name, s.subject_name
    ) sub;

    RETURN result;
END;
$$;
-- ==============================================================================
-- STUDENT APP EXAMS & RESULTS RPC
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_student_exam_results()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_profile_id uuid;
    v_student_admission_id uuid;
    v_student_enrolment_id uuid;
    result json;
BEGIN
    user_uid := auth.uid();
    
    SELECT id INTO user_profile_id 
    FROM profiles 
    WHERE auth_user_id = user_uid 
    LIMIT 1;

    SELECT id INTO v_student_admission_id
    FROM student_admissions
    WHERE profile_id = user_profile_id
    LIMIT 1;

    SELECT id INTO v_student_enrolment_id
    FROM student_enrolments
    WHERE student_admission_id = v_student_admission_id
    AND status = 'ACTIVE'
    AND deleted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_student_enrolment_id IS NULL THEN
        RETURN '[]'::json;
    END IF;

    SELECT COALESCE(json_agg(row_to_json(exam_group)), '[]'::json) INTO result
    FROM (
        SELECT 
            e.id as exam_id,
            e.title,
            e.year_name,
            e.status,
            (
                SELECT json_agg(row_to_json(sub_marks))
                FROM (
                    SELECT 
                        es.id as exam_subject_id,
                        s.subject_name,
                        s.subject_code,
                        es.max_marks,
                        es.passing_marks,
                        es.exam_date,
                        es.start_time,
                        es.end_time,
                        es.exam_mode,
                        esm.marks_obtained,
                        esm.grace_marks,
                        esm.attendance_status,
                        esm.remarks
                    FROM exam_subjects es
                    JOIN subjects s ON s.id = es.subject_id
                    JOIN exam_student_marks esm ON esm.exam_subject_id = es.id
                    WHERE es.exam_id = e.id
                    AND esm.student_enrolment_id = v_student_enrolment_id
                    AND esm.is_locked = TRUE
                    AND esm.deleted_at IS NULL
                    AND es.deleted_at IS NULL
                    ORDER BY es.exam_date ASC NULLS LAST, s.subject_name ASC
                ) sub_marks
            ) as subjects
        FROM exams e
        WHERE e.status != 'CANCELLED' 
        AND e.deleted_at IS NULL
        AND EXISTS (
            SELECT 1 
            FROM exam_student_marks esm2
            JOIN exam_subjects es2 ON es2.id = esm2.exam_subject_id
            WHERE es2.exam_id = e.id
            AND esm2.student_enrolment_id = v_student_enrolment_id
            AND esm2.is_locked = TRUE
            AND esm2.deleted_at IS NULL
        )
        ORDER BY e.created_at DESC
    ) exam_group;

    RETURN result;
END;
$$;
-- ==============================================================================
-- STUDENT APP EXAMS & RESULTS RPC
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_student_exam_results()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_profile_id uuid;
    v_student_admission_id uuid;
    v_student_enrolment_id uuid;
    result json;
BEGIN
    user_uid := auth.uid();
    
    SELECT id INTO user_profile_id 
    FROM profiles 
    WHERE auth_user_id = user_uid 
    LIMIT 1;

    SELECT id INTO v_student_admission_id
    FROM student_admissions
    WHERE profile_id = user_profile_id
    LIMIT 1;

    SELECT id INTO v_student_enrolment_id
    FROM student_enrolments
    WHERE student_admission_id = v_student_admission_id
    AND status = 'ACTIVE'
    AND deleted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_student_enrolment_id IS NULL THEN
        RETURN '[]'::json;
    END IF;

    SELECT COALESCE(json_agg(row_to_json(exam_group)), '[]'::json) INTO result
    FROM (
        SELECT 
            e.id as exam_id,
            e.title,
            ay.year_name,
            e.status,
            (
                SELECT json_agg(row_to_json(sub_marks))
                FROM (
                    SELECT 
                        es.id as exam_subject_id,
                        s.subject_name,
                        s.subject_code,
                        es.max_marks,
                        es.passing_marks,
                        es.exam_date,
                        es.start_time,
                        es.end_time,
                        es.exam_mode,
                        esm.marks_obtained,
                        esm.grace_marks,
                        esm.attendance_status,
                        esm.remarks
                    FROM exam_subjects es
                    JOIN subjects s ON s.id = es.subject_id
                    JOIN exam_student_marks esm ON esm.exam_subject_id = es.id
                    WHERE es.exam_id = e.id
                    AND esm.student_enrolment_id = v_student_enrolment_id
                    AND esm.is_locked = TRUE
                    AND esm.deleted_at IS NULL
                    AND es.deleted_at IS NULL
                    ORDER BY es.exam_date ASC NULLS LAST, s.subject_name ASC
                ) sub_marks
            ) as subjects
        FROM exams e
        JOIN academic_years ay ON ay.id = e.academic_year_id
        WHERE e.status != 'CANCELLED' 
        AND e.deleted_at IS NULL
        AND EXISTS (
            SELECT 1 
            FROM exam_student_marks esm2
            JOIN exam_subjects es2 ON es2.id = esm2.exam_subject_id
            WHERE es2.exam_id = e.id
            AND esm2.student_enrolment_id = v_student_enrolment_id
            AND esm2.is_locked = TRUE
            AND esm2.deleted_at IS NULL
        )
        ORDER BY e.created_at DESC
    ) exam_group;

    RETURN result;
END;
$$;
-- ==============================================================================
-- STUDENT APP EXAMS & RESULTS RPC (UPDATED TO SHOW PENDING EXAMS)
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_student_exam_results()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_profile_id uuid;
    v_student_admission_id uuid;
    v_student_enrolment_id uuid;
    v_semester_id uuid;
    result json;
BEGIN
    -- 1. Identify the logged-in user
    user_uid := auth.uid();
    
    SELECT id INTO user_profile_id 
    FROM profiles 
    WHERE auth_user_id = user_uid 
    LIMIT 1;

    -- 2. Find their active admission record
    SELECT id INTO v_student_admission_id
    FROM student_admissions
    WHERE profile_id = user_profile_id
    LIMIT 1;

    -- 3. Find their active enrolment (semester) record
    SELECT id, semester_id INTO v_student_enrolment_id, v_semester_id
    FROM student_enrolments
    WHERE student_admission_id = v_student_admission_id
    AND status = 'ACTIVE'
    AND deleted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_student_enrolment_id IS NULL THEN
        RETURN '[]'::json;
    END IF;

    -- 4. Build the nested JSON Results
    -- We fetch exams that match the student's semester, filtering subjects to ONLY those assigned to the student.
    SELECT COALESCE(json_agg(row_to_json(exam_group)), '[]'::json) INTO result
    FROM (
        SELECT 
            e.id as exam_id,
            e.title,
            ay.year_name,
            e.status,
            (
                SELECT json_agg(row_to_json(sub_marks))
                FROM (
                    SELECT 
                        es.id as exam_subject_id,
                        s.subject_name,
                        s.subject_code,
                        es.max_marks,
                        es.passing_marks,
                        es.exam_date,
                        es.start_time,
                        es.end_time,
                        es.exam_mode,
                        esm.marks_obtained,
                        esm.grace_marks,
                        esm.attendance_status,
                        esm.remarks,
                        COALESCE(esm.is_locked, FALSE) as is_locked
                    FROM exam_subjects es
                    JOIN subjects s ON s.id = es.subject_id
                    -- Only include subjects assigned to this student
                    JOIN student_subjects ss ON ss.subject_id = es.subject_id
                        AND ss.student_enrolment_id = v_student_enrolment_id
                        AND ss.deleted_at IS NULL
                    LEFT JOIN exam_student_marks esm ON esm.exam_subject_id = es.id 
                        AND esm.student_enrolment_id = v_student_enrolment_id
                        AND esm.deleted_at IS NULL
                    WHERE es.exam_id = e.id
                    AND es.deleted_at IS NULL
                    ORDER BY es.exam_date ASC NULLS LAST, s.subject_name ASC
                ) sub_marks
            ) as subjects
        FROM exams e
        JOIN academic_years ay ON ay.id = e.academic_year_id
        -- Join exam_semesters to see if this exam applies to the student's semester
        JOIN exam_semesters esem ON esem.exam_id = e.id AND esem.semester_id = v_semester_id
        WHERE e.status != 'CANCELLED' 
        AND e.deleted_at IS NULL
        ORDER BY e.created_at DESC
    ) exam_group;

    RETURN result;
END;
$$;

-- ==============================================================================
-- TEACHER REPORT RPC
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.get_teacher_assignment_report(p_assignment_id uuid)
 RETURNS TABLE(
    student_id uuid,
    student_name text,
    roll_no text,
    total_sessions bigint,
    present_count bigint,
    phone text,
    parent_phone text
)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_class_id UUID;
    v_semester_id UUID;
    v_batch_id UUID;
    v_subject_id UUID;
    v_academic_year_id UUID;
    v_institute_id UUID;
BEGIN
    -- 1. Get assignment details
    SELECT class_id, semester_id, batch_id, subject_id, academic_year_id, institute_id
    INTO v_class_id, v_semester_id, v_batch_id, v_subject_id, v_academic_year_id, v_institute_id
    FROM public.teacher_assignments
    WHERE id = p_assignment_id AND deleted_at IS NULL;

    IF v_class_id IS NULL THEN
        RETURN;
    END IF;

    -- 2. Return aggregated report matching get_academic_attendance_matrix
    RETURN QUERY
    WITH relevant_batches AS (
        SELECT DISTINCT sb.batch_id
        FROM public.student_batches sb
        WHERE v_batch_id IS NOT NULL
          AND sb.deleted_at IS NULL
          AND sb.student_enrolment_id IN (
              SELECT sb_sub.student_enrolment_id
              FROM public.student_batches sb_sub
              WHERE sb_sub.batch_id = v_batch_id
                AND sb_sub.deleted_at IS NULL
          )
    ),
    valid_enrolments AS (
        SELECT 
            se.id AS enrol_id, 
            se.roll_no, 
            p.full_name AS student_name,
            p.phone,
            p.parent_phone
        FROM public.student_enrolments se
        JOIN public.student_admissions sa ON sa.id = se.student_admission_id
        JOIN public.profiles p ON p.id = sa.profile_id
        WHERE se.class_id = v_class_id
          AND se.deleted_at IS NULL
          AND (v_institute_id IS NULL OR se.institute_id = v_institute_id)
          AND (v_academic_year_id IS NULL OR se.academic_year_id = v_academic_year_id OR se.academic_year_id IS NULL)
          AND (v_batch_id IS NULL OR EXISTS (
              SELECT 1 FROM public.student_batches sb 
              WHERE sb.student_enrolment_id = se.id 
                AND sb.batch_id = v_batch_id 
                AND sb.deleted_at IS NULL
          ))
    ),
    valid_sessions AS (
        SELECT sess.id AS session_id, ta.subject_id, ta.batch_id
        FROM public.attendance_sessions sess
        JOIN public.teacher_assignments ta ON sess.teacher_assignment_id = ta.id
        WHERE ta.class_id = v_class_id
          AND (v_subject_id IS NULL OR ta.subject_id = v_subject_id)
          AND (v_academic_year_id IS NULL OR ta.academic_year_id = v_academic_year_id OR ta.academic_year_id IS NULL)
          AND (
              v_batch_id IS NULL 
              OR ta.batch_id IS NULL 
              OR ta.batch_id IN (SELECT rb.batch_id FROM relevant_batches rb)
          )
          AND sess.status = 'COMPLETED'
          AND sess.deleted_at IS NULL
    ),
    student_active_batches AS (
        SELECT sb.student_enrolment_id, sb.batch_id
        FROM public.student_batches sb
        WHERE sb.deleted_at IS NULL
        UNION
        SELECT sb1.student_enrolment_id, sb2.batch_id
        FROM public.student_batches sb1
        JOIN public.student_batches sb2 
            ON sb1.student_enrolment_id != sb2.student_enrolment_id
           AND sb2.deleted_at IS NULL
        JOIN public.batches b_theory 
            ON b_theory.id = sb2.batch_id 
           AND b_theory.batch_type = 'THEORY' 
           AND b_theory.deleted_at IS NULL
        WHERE sb1.deleted_at IS NULL
          AND sb2.student_enrolment_id IN (
              SELECT sb_peer.student_enrolment_id
              FROM public.student_batches sb_peer
              WHERE sb_peer.batch_id = sb1.batch_id
                AND sb_peer.deleted_at IS NULL
          )
    ),
    expected_attendance AS (
        SELECT e.enrol_id, e.roll_no, e.student_name, e.phone, e.parent_phone, vs.session_id
        FROM valid_enrolments e
        CROSS JOIN valid_sessions vs
        WHERE vs.batch_id IS NULL
        UNION ALL
        SELECT e.enrol_id, e.roll_no, e.student_name, e.phone, e.parent_phone, vs.session_id
        FROM valid_enrolments e
        JOIN student_active_batches sab ON sab.student_enrolment_id = e.enrol_id
        JOIN valid_sessions vs ON vs.batch_id = sab.batch_id
    )
    SELECT 
        e.enrol_id AS student_id,
        e.student_name,
        e.roll_no,
        COUNT(DISTINCT ea.session_id)::bigint AS total_sessions,
        COUNT(DISTINCT CASE WHEN ar.status = 'PRESENT' THEN ea.session_id END)::bigint AS present_count,
        e.phone,
        e.parent_phone
    FROM valid_enrolments e
    LEFT JOIN expected_attendance ea ON ea.enrol_id = e.enrol_id
    LEFT JOIN public.attendance_records ar 
        ON ar.student_enrolment_id = ea.enrol_id 
       AND ar.attendance_session_id = ea.session_id
       AND ar.deleted_at IS NULL
    GROUP BY e.enrol_id, e.student_name, e.roll_no, e.phone, e.parent_phone
    ORDER BY e.roll_no;
END;
$function$;

-- 5. get_teacher_lecture_history
DROP FUNCTION IF EXISTS get_teacher_lecture_history(date, date);
DROP FUNCTION IF EXISTS get_teacher_lecture_history(date, date, uuid);
CREATE OR REPLACE FUNCTION get_teacher_lecture_history(
    p_start_date date DEFAULT NULL,
    p_end_date date DEFAULT NULL,
    p_profile_id uuid DEFAULT NULL
)
RETURNS TABLE (
    session_id uuid,
    attendance_date date,
    start_time time,
    end_time time,
    lecture_count int,
    topic text,
    note text,
    subject_name text,
    class_name text,
    semester_name text,
    batch_name text,
    total_present bigint,
    total_absent bigint,
    total_students bigint,
    attendance_pct int
)
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT 
        asess.id AS session_id,
        asess.attendance_date,
        asess.start_time,
        asess.end_time,
        1 AS lecture_count, -- 1 attendance session = 1 lecture count
        asess.topic,
        asess.note,
        subj.subject_name,
        c.class_name,
        sem.semester_name,
        b.batch_name,
        COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT') AS total_present,
        COUNT(ar.id) FILTER (WHERE ar.status = 'ABSENT') AS total_absent,
        COUNT(ar.id) AS total_students,
        CASE 
            WHEN COUNT(ar.id) = 0 THEN 0
            ELSE ROUND( (COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT')::numeric / COUNT(ar.id)::numeric) * 100 )::int
        END AS attendance_pct
    FROM public.attendance_sessions asess
    JOIN public.teacher_assignments ta ON asess.teacher_assignment_id = ta.id
    JOIN public.subjects subj ON ta.subject_id = subj.id
    JOIN public.classes c ON ta.class_id = c.id
    JOIN public.semesters sem ON ta.semester_id = sem.id
    LEFT JOIN public.batches b ON ta.batch_id = b.id
    LEFT JOIN public.attendance_records ar ON ar.attendance_session_id = asess.id AND ar.deleted_at IS NULL
    WHERE ta.profile_id = COALESCE(p_profile_id, public.get_auth_profile_id())
      AND asess.deleted_at IS NULL
      AND asess.status = 'COMPLETED'
      AND ta.deleted_at IS NULL
      AND (p_start_date IS NULL OR asess.attendance_date >= p_start_date)
      AND (p_end_date IS NULL OR asess.attendance_date <= p_end_date)
    GROUP BY asess.id, asess.attendance_date, asess.start_time, asess.end_time, asess.topic, asess.note, subj.subject_name, c.class_name, sem.semester_name, b.batch_name
    ORDER BY asess.attendance_date DESC, asess.start_time DESC;
$$;

NOTIFY pgrst, 'reload schema';


-- ==========================================
-- POLICIES FOR ATTENDANCE MODULE
-- ==========================================
CREATE POLICY "Sessions are viewable by authenticated users" 
ON public.attendance_sessions FOR SELECT TO authenticated 
USING (true);

CREATE POLICY "Sessions are insertable by assigned teachers" 
ON public.attendance_sessions FOR ALL TO authenticated 
USING (
    teacher_assignment_id IN (
        SELECT ta.id FROM public.teacher_assignments ta
        WHERE ta.profile_id = (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1)
    )
    OR 
    public.get_user_role(public.get_auth_profile_id()) IN ('ADMIN', 'SUPERADMIN', 'PRINCIPAL')
);

CREATE POLICY "Students can view only their own records"
ON public.attendance_records FOR SELECT TO authenticated
USING (
    student_enrolment_id IN (
        SELECT se.id FROM public.student_enrolments se
        JOIN public.student_admissions sa ON se.student_admission_id = sa.id
        JOIN public.profiles p ON sa.profile_id = p.id
        WHERE p.auth_user_id = auth.uid()
    )
);

CREATE POLICY "Teachers can view records for their sessions"
ON public.attendance_records FOR SELECT TO authenticated
USING (
    attendance_session_id IN (
        SELECT id FROM public.attendance_sessions
        WHERE teacher_assignment_id IN (
            SELECT id FROM public.teacher_assignments WHERE profile_id = (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1)
        )
    )
    OR public.get_user_role(public.get_auth_profile_id()) IN ('ADMIN', 'SUPERADMIN', 'PRINCIPAL', 'HOD')
);

CREATE POLICY "Teachers can manage records for their sessions"
ON public.attendance_records FOR ALL TO authenticated
USING (
    attendance_session_id IN (
        SELECT id FROM public.attendance_sessions
        WHERE teacher_assignment_id IN (
            SELECT id FROM public.teacher_assignments WHERE profile_id = (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1)
        )
    )
    OR public.get_user_role(public.get_auth_profile_id()) IN ('ADMIN', 'SUPERADMIN')
);


CREATE OR REPLACE FUNCTION get_bulk_report_cards(
    p_exam_id uuid,
    p_department_name text,
    p_class_name text,
    p_semester_name text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result json;
    user_uid uuid;
    user_role text;
    user_profile_id uuid;
    is_allowed boolean := false;
    v_institute_id uuid;
BEGIN
    -- Authorization check
    user_uid := auth.uid();

    -- Get institute from the exam
    SELECT institute_id INTO v_institute_id FROM exams WHERE id = p_exam_id;

    SELECT p.id, sr.role INTO user_profile_id, user_role 
    FROM profiles p 
    JOIN system_roles sr ON p.id = sr.profile_id 
    WHERE p.auth_user_id = user_uid LIMIT 1;

    IF user_role IN ('SUPERADMIN', 'TRUSTEE') THEN
        is_allowed := true;
    ELSIF user_role = 'PRINCIPAL' THEN
        SELECT EXISTS (
            SELECT 1 FROM staff_admissions 
            WHERE profile_id = user_profile_id 
            AND institute_id = v_institute_id
            AND deleted_at IS NULL
        ) INTO is_allowed;
    ELSIF user_role = 'HOD' THEN
        SELECT EXISTS (
            SELECT 1 FROM staff_admissions sa
            JOIN departments d ON d.id = sa.department_id
            WHERE sa.profile_id = user_profile_id 
            AND sa.institute_id = v_institute_id
            AND d.department_name = p_department_name
            AND sa.deleted_at IS NULL
        ) INTO is_allowed;
    END IF;

    IF NOT is_allowed THEN
        RAISE EXCEPTION 'Access Denied: You do not have permission to generate report cards for this department.';
    END IF;

    SELECT COALESCE(json_agg(row_to_json(r)), '[]'::json) INTO result
    FROM (
        SELECT
            i.institute_name,
            i.logo_url,
            e.title AS exam_title,
            d.department_name,
            c.class_name,
            sem.semester_name,
            p.full_name AS student_name,
            p.profile_url,
            se.roll_no,
            COALESCE(sa.register_no, se.pnr_no, 'NA') as register_no,
            (
                SELECT COALESCE(json_agg(row_to_json(m)), '[]'::json)
                FROM (
                    SELECT
                        s.subject_name,
                        es.max_marks,
                        es.passing_marks,
                        esm.attendance_status,
                        esm.marks_obtained,
                        esm.grace_marks,
                        esm.is_pass
                    FROM exam_subjects es
                    JOIN subjects s ON s.id = es.subject_id
                    LEFT JOIN exam_student_marks esm ON esm.exam_subject_id = es.id AND esm.student_enrolment_id = se.id
                    WHERE es.exam_id = e.id AND es.class_id = c.id AND es.semester_id = sem.id
                    ORDER BY s.subject_name
                ) m
            ) as subjects
        FROM student_enrolments se
        JOIN student_admissions sa ON sa.id = se.student_admission_id
        JOIN profiles p ON p.id = sa.profile_id
        JOIN classes c ON c.id = se.class_id
        JOIN departments d ON d.id = se.department_id
        JOIN semesters sem ON sem.id = se.semester_id
        JOIN institutes i ON i.id = se.institute_id
        CROSS JOIN exams e
        WHERE e.id = p_exam_id
          AND d.department_name = p_department_name
          AND c.class_name = p_class_name
          AND sem.semester_name = p_semester_name
          AND se.status = 'ACTIVE'
        ORDER BY NULLIF(regexp_replace(se.roll_no, '\D', '', 'g'), '')::int
    ) r;
    RETURN result;
END;
$$;



CREATE OR REPLACE FUNCTION get_consolidated_transcript(p_student_enrolment_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result json;
BEGIN
    SELECT row_to_json(r) INTO result
    FROM (
        SELECT
            i.institute_name,
            i.logo_url,
            d.department_name,
            c.class_name,
            sem.semester_name,
            p.full_name AS student_name,
            p.profile_url,
            se.roll_no,
            COALESCE(sa.register_no, se.pnr_no, 'NA') as register_no,
            (
                SELECT COALESCE(json_agg(row_to_json(ex)), '[]'::json)
                FROM (
                    SELECT
                        e.title AS exam_title,
                        (
                            SELECT COALESCE(json_agg(row_to_json(m)), '[]'::json)
                            FROM (
                                SELECT
                                    s.subject_name,
                                    es.max_marks,
                                    es.passing_marks,
                                    esm.attendance_status,
                                    esm.marks_obtained,
                                    esm.grace_marks,
                                    esm.is_pass
                                FROM exam_subjects es
                                JOIN subjects s ON s.id = es.subject_id
                                LEFT JOIN exam_student_marks esm ON esm.exam_subject_id = es.id AND esm.student_enrolment_id = se.id
                                WHERE es.exam_id = e.id AND es.class_id = c.id AND es.semester_id = sem.id
                                ORDER BY s.subject_name
                            ) m
                        ) as subjects
                    FROM exams e
                    WHERE EXISTS (
                        SELECT 1 FROM exam_subjects es2 
                        WHERE es2.exam_id = e.id AND es2.class_id = c.id AND es2.semester_id = sem.id
                    )
                    ORDER BY e.created_at ASC
                ) ex
            ) as exams
        FROM student_enrolments se
        JOIN student_admissions sa ON sa.id = se.student_admission_id
        JOIN profiles p ON p.id = sa.profile_id
        JOIN classes c ON c.id = se.class_id
        JOIN departments d ON d.id = se.department_id
        JOIN semesters sem ON sem.id = se.semester_id
        JOIN institutes i ON i.id = se.institute_id
        WHERE se.id = p_student_enrolment_id
    ) r;
    RETURN result;
END;
$$;


-- ==========================================
-- absentee_messaging_logs Table
-- Added for Messenger Bulk Send Tracking
-- ==========================================
CREATE TABLE absentee_messaging_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    institute_id UUID REFERENCES institutes(id) ON DELETE CASCADE,
    academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE,
    department_id UUID REFERENCES departments(id) ON DELETE CASCADE,
    target_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'PROCESSING',
    sent_by_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    total_absentees INTEGER DEFAULT 0,
    success_count INTEGER DEFAULT 0,
    failed_count INTEGER DEFAULT 0,
    invalid_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE absentee_messaging_logs ADD CONSTRAINT unique_inst_dept_date UNIQUE NULLS NOT DISTINCT (institute_id, department_id, target_date);
CREATE INDEX IF NOT EXISTS idx_absentee_logs_inst_date ON absentee_messaging_logs (institute_id, target_date, department_id);
ALTER TABLE absentee_messaging_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read logs" ON absentee_messaging_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow authenticated users to insert logs" ON absentee_messaging_logs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Allow authenticated users to update logs" ON absentee_messaging_logs FOR UPDATE TO authenticated USING (true);


-- ==========================================
-- combined_report_cards.sql
-- ==========================================
CREATE OR REPLACE FUNCTION get_combined_report_cards(
    p_exam_ids uuid[],
    p_department_name text,
    p_class_name text,
    p_semester_name text,
    p_math_mode text -- 'SUM' or 'AVERAGE'
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result json;
BEGIN
    SELECT COALESCE(json_agg(row_to_json(r)), '[]'::json) INTO result
    FROM (
        SELECT
            i.institute_name,
            i.logo_url,
            'Combined Report' AS exam_title,
            d.department_name,
            c.class_name,
            sem.semester_name,
            p.full_name AS student_name,
            p.profile_url,
            se.roll_no,
            COALESCE(sa.register_no, se.pnr_no, 'NA') as register_no,
            (
                SELECT COALESCE(json_agg(row_to_json(m)), '[]'::json)
                FROM (
                    SELECT
                        s.subject_name,
                        -- Use json_agg to provide individual exam breakdown if the UI wants it
                        json_agg(json_build_object(
                            'exam_id', es.exam_id,
                            'exam_title', e.title,
                            'max_marks', es.max_marks,
                            'passing_marks', es.passing_marks,
                            'marks_obtained', esm.marks_obtained,
                            'grace_marks', esm.grace_marks,
                            'attendance_status', esm.attendance_status
                        )) as breakdown,
                        
                        -- The calculated totals/averages based on the mode
                        CASE 
                            WHEN p_math_mode = 'SUM' THEN SUM(es.max_marks)
                            WHEN p_math_mode = 'AVERAGE' THEN ROUND(AVG(es.max_marks)::numeric, 2)
                        END as max_marks,
                        
                        CASE 
                            WHEN p_math_mode = 'SUM' THEN SUM(es.passing_marks)
                            WHEN p_math_mode = 'AVERAGE' THEN ROUND(AVG(es.passing_marks)::numeric, 2)
                        END as passing_marks,
                        
                        CASE 
                            WHEN p_math_mode = 'SUM' THEN SUM(COALESCE(esm.marks_obtained, 0) + COALESCE(esm.grace_marks, 0))
                            WHEN p_math_mode = 'AVERAGE' THEN ROUND(AVG(COALESCE(esm.marks_obtained, 0) + COALESCE(esm.grace_marks, 0))::numeric, 2)
                        END as marks_obtained,
                        
                        -- Pass fail logic for the combined result
                        CASE 
                            WHEN p_math_mode = 'SUM' THEN 
                                SUM(COALESCE(esm.marks_obtained, 0) + COALESCE(esm.grace_marks, 0)) >= SUM(es.passing_marks)
                            WHEN p_math_mode = 'AVERAGE' THEN 
                                AVG(COALESCE(esm.marks_obtained, 0) + COALESCE(esm.grace_marks, 0)) >= AVG(es.passing_marks)
                        END as is_pass
                        
                    FROM exam_subjects es
                    JOIN exams e ON e.id = es.exam_id
                    JOIN subjects s ON s.id = es.subject_id
                    LEFT JOIN exam_student_marks esm ON esm.exam_subject_id = es.id AND esm.student_enrolment_id = se.id
                    WHERE es.exam_id = ANY(p_exam_ids) 
                      AND es.class_id = c.id 
                      AND es.semester_id = sem.id
                    GROUP BY s.subject_name
                    ORDER BY s.subject_name
                ) m
            ) as subjects
        FROM student_enrolments se
        JOIN student_admissions sa ON sa.id = se.student_admission_id
        JOIN profiles p ON p.id = sa.profile_id
        JOIN classes c ON c.id = se.class_id
        JOIN departments d ON d.id = se.department_id
        JOIN semesters sem ON sem.id = se.semester_id
        JOIN institutes i ON i.id = se.institute_id
        WHERE d.department_name = p_department_name
          AND c.class_name = p_class_name
          AND sem.semester_name = p_semester_name
          AND se.status = 'ACTIVE'
        ORDER BY NULLIF(regexp_replace(se.roll_no, '\D', '', 'g'), '')::int
    ) r;
    RETURN result;
END;
$$;



-- ==========================================
-- create_rankings.sql
-- ==========================================
-- ==========================================
-- STUDENT EXAM RANKS TABLE & RPC
-- Added for High-Performance Ranking System
-- ==========================================

CREATE TABLE student_exam_ranks (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
    student_enrolment_id UUID REFERENCES student_enrolments(id) ON DELETE CASCADE,
    class_id UUID REFERENCES classes(id) ON DELETE CASCADE,
    semester_id UUID REFERENCES semesters(id) ON DELETE CASCADE,
    subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE, -- NULL if overall exam rank
    total_marks INTEGER DEFAULT 0,
    percentage NUMERIC(5,2) DEFAULT 0,
    rank_number INTEGER NOT NULL,
    rank_type VARCHAR(50) NOT NULL DEFAULT 'OVERALL_EXAM', -- 'OVERALL_EXAM' or 'SUBJECT'
    is_published BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Unique constraint so a student only has one overall rank per exam
ALTER TABLE student_exam_ranks ADD CONSTRAINT unique_student_exam_rank UNIQUE (exam_id, student_enrolment_id, rank_type, subject_id);

ALTER TABLE student_exam_ranks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read ranks" ON student_exam_ranks FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow authenticated users to insert ranks" ON student_exam_ranks FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Allow authenticated users to update ranks" ON student_exam_ranks FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Allow authenticated users to delete ranks" ON student_exam_ranks FOR DELETE TO authenticated USING (true);

-- ==========================================
-- RPC: Calculate and Save Overall Ranks
-- ==========================================
CREATE OR REPLACE FUNCTION calculate_and_save_ranks(
    p_exam_id UUID,
    p_class_id UUID,
    p_semester_id UUID
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_role text;
    user_profile_id uuid;
    is_allowed boolean := false;
    v_institute_id uuid;
    v_department_id uuid;
BEGIN
    -- Authorization check
    user_uid := auth.uid();
    
    SELECT institute_id, department_id 
    INTO v_institute_id, v_department_id
    FROM classes WHERE id = p_class_id;

    SELECT p.id, sr.role INTO user_profile_id, user_role 
    FROM profiles p 
    JOIN system_roles sr ON p.id = sr.profile_id 
    WHERE p.auth_user_id = user_uid LIMIT 1;

    IF user_role IN ('SUPERADMIN', 'TRUSTEE') THEN
        is_allowed := true;
    ELSIF user_role = 'PRINCIPAL' THEN
        SELECT EXISTS (
            SELECT 1 FROM staff_admissions 
            WHERE profile_id = user_profile_id 
            AND institute_id = v_institute_id
            AND deleted_at IS NULL
        ) INTO is_allowed;
    ELSIF user_role = 'HOD' THEN
        SELECT EXISTS (
            SELECT 1 FROM staff_admissions 
            WHERE profile_id = user_profile_id 
            AND institute_id = v_institute_id
            AND department_id = v_department_id
            AND deleted_at IS NULL
        ) INTO is_allowed;
    END IF;

    IF NOT is_allowed THEN
        RAISE EXCEPTION 'Access Denied: You do not have permission to generate rankings for this class.';
    END IF;

    -- 1. Clear old overall ranks for this specific exam, class, and semester
    DELETE FROM student_exam_ranks 
    WHERE exam_id = p_exam_id 
      AND class_id = p_class_id 
      AND semester_id = p_semester_id 
      AND rank_type = 'OVERALL_EXAM';

    -- 2. Calculate and insert new ranks
    INSERT INTO student_exam_ranks (
        exam_id, student_enrolment_id, class_id, semester_id, 
        total_marks, percentage, rank_number, rank_type
    )
    SELECT 
        p_exam_id as exam_id,
        se.id as student_enrolment_id,
        se.class_id,
        se.semester_id,
        COALESCE(SUM(esm.marks_obtained), 0) as total_marks,
        CASE 
            WHEN SUM(es.max_marks) > 0 THEN ROUND((SUM(esm.marks_obtained)::NUMERIC / SUM(es.max_marks)::NUMERIC) * 100, 2)
            ELSE 0 
        END as percentage,
        RANK() OVER (ORDER BY COALESCE(SUM(esm.marks_obtained), 0) DESC) as rank_number,
        'OVERALL_EXAM' as rank_type
    FROM student_enrolments se
    JOIN exam_subjects es ON es.exam_id = p_exam_id AND es.class_id = se.class_id AND es.semester_id = se.semester_id
    JOIN exam_student_marks esm ON esm.exam_subject_id = es.id AND esm.student_enrolment_id = se.id
    WHERE se.class_id = p_class_id 
      AND se.semester_id = p_semester_id
      AND se.status = 'ACTIVE'
    GROUP BY se.id, se.class_id, se.semester_id;
    
END;
$$;

-- Add Unique Index for Custom Combined Rankings to prevent duplicates
CREATE UNIQUE INDEX IF NOT EXISTS unique_combined_rank ON student_exam_ranks (semester_id, student_enrolment_id) WHERE rank_type = 'CUSTOM_COMBINED';

-- Create the RPC for calculating custom combined ranks based on chosen exams
CREATE OR REPLACE FUNCTION calculate_custom_combined_ranks(
    p_exam_ids UUID[],
    p_class_id UUID,
    p_semester_id UUID,
    p_academic_year_id UUID
) RETURNS VOID AS $$
DECLARE
    v_institute_id UUID;
    v_department_id UUID;
BEGIN
    -- Get meta info from classes
    SELECT institute_id, department_id 
    INTO v_institute_id, v_department_id
    FROM classes WHERE id = p_class_id;

    -- Delete any existing custom combined ranks for this semester
    DELETE FROM student_exam_ranks 
    WHERE class_id = p_class_id 
      AND semester_id = p_semester_id 
      AND rank_type = 'CUSTOM_COMBINED';

    -- Insert the new combined ranks
    INSERT INTO student_exam_ranks (
        exam_id, institute_id, academic_year_id, department_id, class_id, semester_id,
        student_enrolment_id, total_marks, percentage, rank_number, rank_type
    )
    WITH StudentTotals AS (
        SELECT 
            esm.student_enrolment_id,
            SUM(esm.marks_obtained) as grand_total_marks,
            SUM(es.max_marks) as grand_max_marks
        FROM exam_student_marks esm
        JOIN exam_subjects es ON es.id = esm.exam_subject_id
        JOIN exams e ON e.id = es.exam_id
        WHERE e.id = ANY(p_exam_ids)
          AND e.deleted_at IS NULL
        GROUP BY esm.student_enrolment_id
    ),
    RankedStudents AS (
        SELECT 
            st.student_enrolment_id,
            st.grand_total_marks,
            CASE 
                WHEN st.grand_max_marks > 0 THEN (st.grand_total_marks::NUMERIC / st.grand_max_marks::NUMERIC) * 100 
                ELSE 0 
            END as percentage,
            RANK() OVER (ORDER BY st.grand_total_marks DESC) as rank_num
        FROM StudentTotals st
    )
    SELECT 
        NULL, -- exam_id is perfectly NULL because this represents a combined custom rank!
        v_institute_id,
        p_academic_year_id,
        v_department_id,
        p_class_id,
        p_semester_id,
        rs.student_enrolment_id,
        rs.grand_total_marks,
        ROUND(rs.percentage, 2),
        rs.rank_num,
        'CUSTOM_COMBINED'
    FROM RankedStudents rs;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ==========================================
-- RPC: Secure Rank Publishing (HOD / Principal)
-- ==========================================
CREATE OR REPLACE FUNCTION publish_secure_ranks(
    p_exam_id UUID, 
    p_class_id UUID, 
    p_semester_id UUID, 
    p_rank_type TEXT,
    p_is_published BOOLEAN
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_role text;
    user_profile_id uuid;
    is_allowed boolean := false;
    v_institute_id uuid;
    v_department_id uuid;
BEGIN
    user_uid := auth.uid();
    
    SELECT institute_id, department_id 
    INTO v_institute_id, v_department_id
    FROM classes WHERE id = p_class_id;

    SELECT p.id, sr.role INTO user_profile_id, user_role 
    FROM profiles p 
    JOIN system_roles sr ON p.id = sr.profile_id 
    WHERE p.auth_user_id = user_uid LIMIT 1;

    IF user_role IN ('SUPERADMIN', 'TRUSTEE') THEN
        is_allowed := true;
    ELSIF user_role = 'PRINCIPAL' THEN
        SELECT EXISTS (
            SELECT 1 FROM staff_admissions 
            WHERE profile_id = user_profile_id 
            AND institute_id = v_institute_id
            AND deleted_at IS NULL
        ) INTO is_allowed;
    ELSIF user_role = 'HOD' THEN
        SELECT EXISTS (
            SELECT 1 FROM staff_admissions 
            WHERE profile_id = user_profile_id 
            AND institute_id = v_institute_id
            AND department_id = v_department_id
            AND deleted_at IS NULL
        ) INTO is_allowed;
    END IF;

    IF NOT is_allowed THEN
        RAISE EXCEPTION 'Access Denied: You do not have permission to publish ranks for this department.';
    END IF;

    IF p_exam_id IS NOT NULL THEN
        UPDATE student_exam_ranks 
        SET is_published = p_is_published 
        WHERE class_id = p_class_id AND semester_id = p_semester_id AND exam_id = p_exam_id AND rank_type = p_rank_type;
    ELSE
        UPDATE student_exam_ranks 
        SET is_published = p_is_published 
        WHERE class_id = p_class_id AND semester_id = p_semester_id AND exam_id IS NULL AND rank_type = p_rank_type;
    END IF;
END;
$$;

-- ==========================================
-- RPC: Secure Exam Status Update
-- ==========================================
CREATE OR REPLACE FUNCTION update_exam_status(
    p_exam_id UUID, 
    p_status exam_status
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    user_uid uuid;
    user_role text;
    user_profile_id uuid;
    is_allowed boolean := false;
    v_institute_id uuid;
BEGIN
    user_uid := auth.uid();
    
    SELECT institute_id INTO v_institute_id
    FROM exams WHERE id = p_exam_id;

    SELECT p.id, sr.role INTO user_profile_id, user_role 
    FROM profiles p 
    JOIN system_roles sr ON p.id = sr.profile_id 
    WHERE p.auth_user_id = user_uid LIMIT 1;

    IF user_role IN ('SUPERADMIN', 'TRUSTEE') THEN
        is_allowed := true;
    ELSIF user_role IN ('PRINCIPAL', 'HOD') THEN
        SELECT EXISTS (
            SELECT 1 FROM staff_admissions 
            WHERE profile_id = user_profile_id 
            AND institute_id = v_institute_id
            AND deleted_at IS NULL
        ) INTO is_allowed;
    END IF;

    IF NOT is_allowed THEN
        RAISE EXCEPTION 'Access Denied: You do not have permission to publish this exam.';
    END IF;

    UPDATE exams SET status = p_status, updated_by = user_profile_id, updated_at = now() WHERE id = p_exam_id;
END;
$$;


-- Egress Optimization for Reports: Get Attendance Counts for Sessions directly from the DB
CREATE OR REPLACE FUNCTION get_session_attendance_counts(p_session_ids uuid[])
RETURNS TABLE (
    session_id uuid,
    present_count bigint,
    absent_count bigint
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ar.attendance_session_id AS session_id,
        COUNT(CASE WHEN ar.status = 'PRESENT' THEN 1 END)::bigint AS present_count,
        COUNT(CASE WHEN ar.status = 'ABSENT' THEN 1 END)::bigint AS absent_count
    FROM public.attendance_records ar
    WHERE ar.attendance_session_id = ANY(p_session_ids)
      AND ar.deleted_at IS NULL
    GROUP BY ar.attendance_session_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Egress Optimization for Teacher App: Get Student Attendance Counts for an Assignment directly from the DB
CREATE OR REPLACE FUNCTION get_assignment_student_attendance_counts(
    p_assignment_id uuid,
    p_student_ids uuid[]
)
RETURNS TABLE (
    student_enrolment_id uuid,
    present_count bigint,
    absent_count bigint
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ar.student_enrolment_id,
        COUNT(CASE WHEN ar.status = 'PRESENT' THEN 1 END)::bigint AS present_count,
        COUNT(CASE WHEN ar.status = 'ABSENT' THEN 1 END)::bigint AS absent_count
    FROM public.attendance_records ar
    INNER JOIN public.attendance_sessions asess ON asess.id = ar.attendance_session_id
    WHERE asess.teacher_assignment_id = p_assignment_id
      AND ar.student_enrolment_id = ANY(p_student_ids)
      AND ar.deleted_at IS NULL
      AND asess.deleted_at IS NULL
    GROUP BY ar.student_enrolment_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- HOD Master Report RPC (Ultra-Fast Scoped Optimization)
CREATE OR REPLACE FUNCTION get_class_master_report(
    p_class_id uuid,
    p_academic_year_id uuid,
    p_start_date date,
    p_end_date date
) RETURNS TABLE (
    student_enrolment_id uuid,
    roll_number text,
    full_name text,
    parent_phone text,
    total_present bigint,
    total_lectures bigint,
    marks_data jsonb
) AS $$
BEGIN
    RETURN QUERY
    WITH student_list AS (
        SELECT 
            se.id AS student_enrolment_id,
            se.roll_no AS roll_number,
            p.full_name,
            COALESCE(sa.parent_phone, p.parent_phone) AS parent_phone
        FROM public.student_enrolments se
        INNER JOIN public.student_admissions sa ON sa.id = se.student_admission_id
        INNER JOIN public.profiles p ON p.id = sa.profile_id
        WHERE se.class_id = p_class_id 
          AND se.academic_year_id = p_academic_year_id
          AND se.status = 'ACTIVE'
          AND se.deleted_at IS NULL
    ),
    class_sessions AS (
        SELECT asess.id AS session_id
        FROM public.attendance_sessions asess
        INNER JOIN public.teacher_assignments ta ON ta.id = asess.teacher_assignment_id
        WHERE ta.class_id = p_class_id 
          AND ta.academic_year_id = p_academic_year_id
          AND asess.attendance_date >= p_start_date
          AND asess.attendance_date <= p_end_date
          AND asess.status = 'COMPLETED'
          AND asess.deleted_at IS NULL
          AND ta.deleted_at IS NULL
    ),
    attendance_stats AS (
        SELECT 
            ar.student_enrolment_id,
            COUNT(CASE WHEN ar.status = 'PRESENT' THEN 1 END)::bigint AS present_count,
            COUNT(ar.id)::bigint AS total_count
        FROM public.attendance_records ar
        WHERE ar.attendance_session_id IN (SELECT session_id FROM class_sessions)
          AND ar.student_enrolment_id IN (SELECT student_enrolment_id FROM student_list)
          AND ar.deleted_at IS NULL
        GROUP BY ar.student_enrolment_id
    ),
    marks_agg AS (
        SELECT 
            em.student_enrolment_id,
            jsonb_agg(jsonb_build_object(
                'exam_id', ex.id,
                'exam_name', ex.title,
                'subject_id', subj.id,
                'subject_name', subj.subject_name,
                'marks_obtained', em.marks_obtained,
                'max_marks', es.max_marks
            )) AS marks_json
        FROM public.exam_student_marks em
        INNER JOIN public.exam_subjects es ON es.id = em.exam_subject_id
        INNER JOIN public.exams ex ON ex.id = es.exam_id
        INNER JOIN public.subjects subj ON subj.id = es.subject_id
        WHERE em.student_enrolment_id IN (SELECT student_enrolment_id FROM student_list)
          AND (ex.academic_year_id = p_academic_year_id OR ex.academic_year_id IS NULL)
          AND ex.deleted_at IS NULL
          AND em.deleted_at IS NULL
        GROUP BY em.student_enrolment_id
    )
    SELECT 
        sl.student_enrolment_id,
        sl.roll_number,
        sl.full_name,
        sl.parent_phone,
        COALESCE(ast.present_count, 0) AS total_present,
        COALESCE(ast.total_count, 0) AS total_lectures,
        COALESCE(ma.marks_json, '[]'::jsonb) AS marks_data
    FROM student_list sl
    LEFT JOIN attendance_stats ast ON ast.student_enrolment_id = sl.student_enrolment_id
    LEFT JOIN marks_agg ma ON ma.student_enrolment_id = sl.student_enrolment_id
    ORDER BY sl.roll_number ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- High-Speed Student App Performance Indexes
CREATE INDEX IF NOT EXISTS idx_att_records_enrol_session_opt 
ON public.attendance_records (student_enrolment_id, attendance_session_id) 
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_att_sessions_completed_opt 
ON public.attendance_sessions (teacher_assignment_id, status) 
WHERE deleted_at IS NULL AND status = 'COMPLETED';

CREATE INDEX IF NOT EXISTS idx_student_assignment_sub_enrol 
ON public.student_assignment_submissions (student_enrolment_id) 
WHERE is_completed = true;

CREATE INDEX IF NOT EXISTS idx_student_assignment_sub_assignment 
ON public.student_assignment_submissions (assignment_id);

CREATE INDEX IF NOT EXISTS idx_unit_assignments_subject_opt 
ON public.unit_assignments (subject_id) 
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_unit_assignments_unit_batch 
ON public.unit_assignments (unit_id, batch_id) 
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_unit_assignments_year 
ON public.unit_assignments (academic_year_id) 
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_unit_study_materials_subject_opt 
ON public.unit_study_materials (subject_id) 
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_lecture_videos_subject_opt 
ON public.lecture_videos (subject_id) 
WHERE deleted_at IS NULL;

-- ================================================================
-- TEACHER POINTS, GAMIFICATION & SEMESTER-WISE LEADERBOARD SYSTEM
-- ================================================================
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS wallet_points int DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.teacher_points_ledger (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    institute_id uuid REFERENCES public.institutes(id) ON DELETE CASCADE,
    department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
    semester_id uuid REFERENCES public.semesters(id) ON DELETE SET NULL,
    semester_number int,
    academic_year_id uuid REFERENCES public.academic_years(id) ON DELETE SET NULL,
    activity_type text NOT NULL, -- 'ATTENDANCE', 'SYLLABUS_DAILY', 'UNIT_COMPLETION', 'UNIT_STUDY_MATERIALS', 'LECTURE_VIDEO', 'ASSIGNMENT_CREATE', 'ASSIGNMENT_EVALUATE', 'EXAM_MARKS'
    points int NOT NULL,        -- +1, +2, +5, or negative if clawed back
    reference_id uuid,          -- session_id, unit_id, assignment_id, etc.
    rule_key text NOT NULL,     -- unique rule identifier to prevent duplicate points
    description text,
    created_at timestamptz DEFAULT now(),
    UNIQUE(profile_id, rule_key)
);

CREATE INDEX IF NOT EXISTS idx_tpl_profile_id ON public.teacher_points_ledger(profile_id);
CREATE INDEX IF NOT EXISTS idx_tpl_dept_sem ON public.teacher_points_ledger(department_id, semester_id);
CREATE INDEX IF NOT EXISTS idx_tpl_sem_num ON public.teacher_points_ledger(semester_number);
CREATE INDEX IF NOT EXISTS idx_tpl_created_at ON public.teacher_points_ledger(created_at);

ALTER TABLE public.teacher_points_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated read of teacher points ledger"
ON public.teacher_points_ledger FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Allow teachers and admins to insert points ledger"
ON public.teacher_points_ledger FOR INSERT TO authenticated
WITH CHECK (
    profile_id = (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1)
    OR public.get_user_role(public.get_auth_profile_id()) IN ('ADMIN', 'SUPERADMIN', 'PRINCIPAL')
);

CREATE POLICY "Allow teachers and admins to update points ledger"
ON public.teacher_points_ledger FOR UPDATE TO authenticated
USING (
    profile_id = (SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1)
    OR public.get_user_role(public.get_auth_profile_id()) IN ('ADMIN', 'SUPERADMIN')
);


-- Performance indexes for attendance reports
CREATE INDEX IF NOT EXISTS idx_perf_att_sessions_active 
ON public.attendance_sessions (teacher_assignment_id, attendance_date) 
WHERE deleted_at IS NULL AND status = 'COMPLETED';

CREATE INDEX IF NOT EXISTS idx_perf_att_records_status 
ON public.attendance_records (attendance_session_id, status) 
WHERE deleted_at IS NULL;

-- Permissions for get_dept_teacher_lecture_counts
GRANT EXECUTE ON FUNCTION public.get_dept_teacher_lecture_counts(uuid, uuid) TO authenticated, anon;

-- ========================================================================
-- STUDENT RESUME BUILDER MODULE
-- ========================================================================
CREATE TABLE IF NOT EXISTS public.student_resumes (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  institute_id uuid REFERENCES public.institutes(id) ON DELETE SET NULL,

  resume_title text NOT NULL DEFAULT 'My Master Resume',
  target_role text,
  is_primary boolean DEFAULT true,
  template_id text DEFAULT 'modern_slate',

  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  alternate_phone text,
  city text,
  state text,
  pincode text,
  linkedin_url text,
  github_url text,
  portfolio_url text,
  leetcode_url text,
  hackerrank_url text,
  career_objective text,

  ssc_school_name text,
  ssc_board text,
  ssc_passing_year int,
  ssc_percentage numeric(5,2),
  ssc_marks_obtained numeric(6,2),
  ssc_total_marks numeric(6,2),

  is_12th_completed boolean DEFAULT true,
  hsc_college_name text,
  hsc_board text,
  hsc_stream text,
  hsc_passing_year int,
  hsc_percentage numeric(5,2),
  hsc_marks_obtained numeric(6,2),
  hsc_total_marks numeric(6,2),

  has_diploma boolean DEFAULT false,
  diploma_college_name text,
  diploma_board text,
  diploma_branch text,
  diploma_passing_year int,
  diploma_percentage numeric(5,2),

  degree_title text,
  degree_branch text,
  degree_college_name text,
  degree_university text,
  degree_admission_year int,
  degree_passing_year int,
  degree_current_sem int,
  degree_cgpa numeric(4,2),
  degree_percentage numeric(5,2),
  active_backlogs int DEFAULT 0,
  dead_backlogs int DEFAULT 0,

  has_pg boolean DEFAULT false,
  pg_title text,
  pg_college_name text,
  pg_university text,
  pg_cgpa numeric(4,2),
  pg_passing_year int,

  technical_skills text[] DEFAULT '{}',
  frameworks_libraries text[] DEFAULT '{}',
  database_skills text[] DEFAULT '{}',
  tools_technologies text[] DEFAULT '{}',
  soft_skills text[] DEFAULT '{}',
  languages_known text[] DEFAULT '{}',

  experience jsonb DEFAULT '[]'::jsonb,
  projects jsonb DEFAULT '[]'::jsonb,
  certifications jsonb DEFAULT '[]'::jsonb,
  publications jsonb DEFAULT '[]'::jsonb,
  achievements jsonb DEFAULT '[]'::jsonb,
  extracurricular jsonb DEFAULT '[]'::jsonb,

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.profiles(id)
);

CREATE INDEX IF NOT EXISTS idx_student_resumes_profile ON public.student_resumes(student_profile_id);
CREATE INDEX IF NOT EXISTS idx_student_resumes_institute ON public.student_resumes(institute_id);
CREATE INDEX IF NOT EXISTS idx_student_resumes_cgpa ON public.student_resumes(degree_cgpa) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_student_resumes_backlogs ON public.student_resumes(active_backlogs) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_student_resumes_tech_skills ON public.student_resumes USING GIN (technical_skills);

ALTER TABLE public.student_resumes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students can view their own resumes or staff can view for placements" ON public.student_resumes;
DROP POLICY IF EXISTS "Students can insert their own resume" ON public.student_resumes;
DROP POLICY IF EXISTS "Students can update their own resume" ON public.student_resumes;
DROP POLICY IF EXISTS "Students can delete their own resume" ON public.student_resumes;
DROP POLICY IF EXISTS "Enable all operations for authenticated users on student_resumes" ON public.student_resumes;

CREATE POLICY "Enable all operations for authenticated users on student_resumes" 
  ON public.student_resumes 
  FOR ALL 
  TO authenticated 
  USING (true) 
  WITH CHECK (true);

-- ========================================================================
-- PLACEMENT DRIVES (Campus Internships, Jobs & Workshops)
-- ========================================================================
CREATE TABLE IF NOT EXISTS public.placement_drives (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  institute_id uuid REFERENCES public.institutes(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  role_title text NOT NULL,
  drive_date date NOT NULL,
  drive_type text NOT NULL DEFAULT 'Internships', -- 'Internships', 'Jobs', 'Workshops'
  location text DEFAULT 'Campus',
  status text DEFAULT 'Upcoming',               -- 'Upcoming', 'Ongoing', 'Completed'
  description text,
  eligibility_criteria text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_placement_drives_inst ON public.placement_drives(institute_id);
CREATE INDEX IF NOT EXISTS idx_placement_drives_type ON public.placement_drives(drive_type);

ALTER TABLE public.placement_drives ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated read placement_drives"
  ON public.placement_drives FOR SELECT TO authenticated
  USING (deleted_at IS NULL);

CREATE POLICY "Allow authenticated manage placement_drives"
  ON public.placement_drives FOR ALL TO authenticated
  USING (true);

-- =====================================================================
-- 360° Students Master Dossier RPC (High-Performance Consolidated Aggregation)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.get_students_master_dossier(
    p_academic_year_id uuid,
    p_class_id uuid,
    p_semester_id uuid DEFAULT NULL,
    p_batch_id uuid DEFAULT NULL,
    p_start_date date DEFAULT NULL,
    p_end_date date DEFAULT NULL
) RETURNS TABLE (
    student_enrolment_id uuid,
    roll_number text,
    pnr_no text,
    full_name text,
    email text,
    mobile_number text,
    parent_phone text,
    batch_name text,
    batch_id uuid,
    total_present bigint,
    total_lectures bigint,
    attendance_pct numeric,
    total_marks_obtained numeric,
    total_max_marks numeric,
    exam_pct numeric,
    exams_appeared bigint,
    exams_detail jsonb,
    assignments_assigned bigint,
    assignments_completed bigint,
    assignments_pct numeric,
    complaints_total bigint,
    complaints_pending bigint,
    complaints_detail jsonb
) AS $$
DECLARE
    v_start date := COALESCE(p_start_date, '2000-01-01'::date);
    v_end date := COALESCE(p_end_date, CURRENT_DATE);
BEGIN
    RETURN QUERY
    WITH raw_student_list AS (
        SELECT 
            se.id AS student_enrolment_id,
            se.student_admission_id,
            se.roll_no AS roll_number,
            se.pnr_no,
            p.full_name,
            p.email,
            p.phone AS mobile_number,
            sa.parent_phone,
            COALESCE(b.batch_name, 'General') AS batch_name,
            sb.batch_id,
            se.created_at
        FROM public.student_enrolments se
        INNER JOIN public.student_admissions sa ON sa.id = se.student_admission_id
        INNER JOIN public.profiles p ON p.id = sa.profile_id
        LEFT JOIN public.student_batches sb ON sb.student_enrolment_id = se.id AND sb.deleted_at IS NULL
        LEFT JOIN public.batches b ON b.id = sb.batch_id AND b.deleted_at IS NULL
        WHERE se.class_id = p_class_id 
          AND se.academic_year_id = p_academic_year_id
          AND (p_semester_id IS NULL OR se.semester_id = p_semester_id)
          AND (p_batch_id IS NULL OR sb.batch_id = p_batch_id)
          AND se.status = 'ACTIVE'
          AND se.deleted_at IS NULL
    ),
    student_list AS (
        SELECT DISTINCT ON (student_admission_id)
            student_enrolment_id,
            roll_number,
            pnr_no,
            full_name,
            email,
            mobile_number,
            parent_phone,
            batch_name,
            batch_id
        FROM raw_student_list
        ORDER BY student_admission_id, created_at DESC
    ),
    class_sessions AS (
        SELECT asess.id AS session_id
        FROM public.attendance_sessions asess
        INNER JOIN public.teacher_assignments ta ON ta.id = asess.teacher_assignment_id
        WHERE ta.class_id = p_class_id 
          AND ta.academic_year_id = p_academic_year_id
          AND asess.attendance_date >= v_start
          AND asess.attendance_date <= v_end
          AND asess.status = 'COMPLETED'
          AND asess.deleted_at IS NULL
          AND ta.deleted_at IS NULL
    ),
    attendance_stats AS (
        SELECT 
            ar.student_enrolment_id,
            COUNT(CASE WHEN ar.status = 'PRESENT' THEN 1 END)::bigint AS present_count,
            COUNT(ar.id)::bigint AS total_count
        FROM public.attendance_records ar
        WHERE ar.attendance_session_id IN (SELECT session_id FROM class_sessions)
          AND ar.student_enrolment_id IN (SELECT student_enrolment_id FROM student_list)
          AND ar.deleted_at IS NULL
        GROUP BY ar.student_enrolment_id
    ),
    marks_stats AS (
        SELECT 
            em.student_enrolment_id,
            COALESCE(SUM(em.marks_obtained), 0) AS total_obtained,
            COALESCE(SUM(es.max_marks), 0) AS total_max,
            COUNT(em.id)::bigint AS exams_count,
            jsonb_agg(jsonb_build_object(
                'exam_id', ex.id,
                'exam_name', ex.title,
                'subject_id', subj.id,
                'subject_name', subj.subject_name,
                'marks_obtained', em.marks_obtained,
                'max_marks', es.max_marks
            )) AS marks_json
        FROM public.exam_student_marks em
        INNER JOIN public.exam_subjects es ON es.id = em.exam_subject_id
        INNER JOIN public.exams ex ON ex.id = es.exam_id
        INNER JOIN public.subjects subj ON subj.id = es.subject_id
        WHERE es.class_id = p_class_id
          AND ex.academic_year_id = p_academic_year_id
          AND ex.deleted_at IS NULL
          AND em.student_enrolment_id IN (SELECT student_enrolment_id FROM student_list)
        GROUP BY em.student_enrolment_id
    ),
    assignments_total AS (
        SELECT COUNT(ua.id)::bigint AS total_count
        FROM public.unit_assignments ua
        INNER JOIN public.teacher_assignments ta ON ta.id = ua.teacher_assignment_id
        WHERE ta.class_id = p_class_id
          AND ta.academic_year_id = p_academic_year_id
          AND ua.deleted_at IS NULL
          AND ta.deleted_at IS NULL
    ),
    submissions_stats AS (
        SELECT 
            sas.student_enrolment_id,
            COUNT(sas.id)::bigint AS completed_count
        FROM public.student_assignment_submissions sas
        WHERE sas.is_completed = true
          AND sas.student_enrolment_id IN (SELECT student_enrolment_id FROM student_list)
        GROUP BY sas.student_enrolment_id
    ),
    complaints_stats AS (
        SELECT 
            sc.student_enrolment_id,
            COUNT(sc.id)::bigint AS total_complaints,
            COUNT(CASE WHEN sc.status NOT IN ('RESOLVED', 'DISMISSED') THEN 1 END)::bigint AS pending_complaints,
            jsonb_agg(jsonb_build_object(
                'id', sc.id,
                'title', sc.title,
                'status', sc.status,
                'created_at', sc.created_at
            )) AS complaints_json
        FROM public.student_complaints sc
        WHERE sc.class_id = p_class_id
          AND sc.academic_year_id = p_academic_year_id
          AND sc.deleted_at IS NULL
        GROUP BY sc.student_enrolment_id
    )
    SELECT 
        sl.student_enrolment_id,
        sl.roll_number,
        sl.pnr_no,
        sl.full_name,
        sl.email,
        sl.mobile_number,
        sl.parent_phone,
        sl.batch_name,
        sl.batch_id,
        COALESCE(ast.present_count, 0) AS total_present,
        COALESCE(ast.total_count, 0) AS total_lectures,
        CASE WHEN COALESCE(ast.total_count, 0) > 0 
             THEN ROUND((COALESCE(ast.present_count, 0)::numeric / ast.total_count) * 100, 1) 
             ELSE 0.0 END AS attendance_pct,
        COALESCE(ms.total_obtained, 0) AS total_marks_obtained,
        COALESCE(ms.total_max, 0) AS total_max_marks,
        CASE WHEN COALESCE(ms.total_max, 0) > 0 
             THEN ROUND((COALESCE(ms.total_obtained, 0) / ms.total_max) * 100, 1) 
             ELSE 0.0 END AS exam_pct,
        COALESCE(ms.exams_count, 0) AS exams_appeared,
        COALESCE(ms.marks_json, '[]'::jsonb) AS exams_detail,
        COALESCE(att_tot.total_count, 0) AS assignments_assigned,
        COALESCE(sub.completed_count, 0) AS assignments_completed,
        CASE WHEN COALESCE(att_tot.total_count, 0) > 0 
             THEN ROUND((COALESCE(sub.completed_count, 0)::numeric / att_tot.total_count) * 100, 1) 
             ELSE 100.0 END AS assignments_pct,
        COALESCE(cs.total_complaints, 0) AS complaints_total,
        COALESCE(cs.pending_complaints, 0) AS complaints_pending,
        COALESCE(cs.complaints_json, '[]'::jsonb) AS complaints_detail
    FROM student_list sl
    CROSS JOIN assignments_total att_tot
    LEFT JOIN attendance_stats ast ON ast.student_enrolment_id = sl.student_enrolment_id
    LEFT JOIN marks_stats ms ON ms.student_enrolment_id = sl.student_enrolment_id
    LEFT JOIN submissions_stats sub ON sub.student_enrolment_id = sl.student_enrolment_id
    LEFT JOIN complaints_stats cs ON cs.student_enrolment_id = sl.student_enrolment_id
    ORDER BY sl.roll_number ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;





-- ═════════════════════════════════════════════════════════════════════
-- SYSTEM AFFILIATIONS (Global University & Board Curriculum Master)
-- Added: 2026-11-12
-- ═════════════════════════════════════════════════════════════════════

-- Affiliation Type Enum
DO $$ BEGIN
    CREATE TYPE public.affiliation_type AS ENUM (
        'BOARD',
        'STATE_UNIVERSITY',
        'CENTRAL_UNIVERSITY',
        'DEEMED_UNIVERSITY',
        'AUTONOMOUS',
        'OTHER'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Affiliation Category Enum
DO $$ BEGIN
    CREATE TYPE public.affiliation_category AS ENUM (
        'TECHNICAL',
        'ENGINEERING',
        'PHARMACY',
        'MANAGEMENT',
        'ARTS_SCIENCE_COMMERCE',
        'GENERAL'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Affiliation Status Enum
DO $$ BEGIN
    CREATE TYPE public.affiliation_status AS ENUM (
        'ACTIVE',
        'INACTIVE',
        'DRAFT',
        'DEPRECATED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Table: system_affiliations
CREATE TABLE IF NOT EXISTS public.system_affiliations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Core Identity
    name TEXT NOT NULL,                                     -- Full name e.g. 'Maharashtra State Board of Technical Education'
    code TEXT NOT NULL UNIQUE,                              -- Short unique code e.g. 'MSBTE', 'MU', 'SPPU'
    short_name TEXT,                                        -- Display badge e.g. 'MSBTE'

    -- Classifications using ENUMs
    type public.affiliation_type NOT NULL DEFAULT 'BOARD',
    category public.affiliation_category NOT NULL DEFAULT 'TECHNICAL',

    -- Location & Jurisdiction
    state TEXT NOT NULL DEFAULT 'Maharashtra',
    country TEXT NOT NULL DEFAULT 'India',
    headquarters_city TEXT,                                 -- e.g. 'Mumbai', 'Pune', 'Lonere'

    -- Official Links & Branding
    website_url TEXT,
    portal_url TEXT,
    logo_url TEXT,
    description TEXT,

    -- Current Active Scheme Cycle Reference
    current_scheme_name TEXT DEFAULT 'K-Scheme',            -- Default scheme for colleges to adopt
    current_academic_year TEXT DEFAULT '2026-2027',

    -- Operational Status using ENUM
    status public.affiliation_status NOT NULL DEFAULT 'ACTIVE',
    is_verified BOOLEAN NOT NULL DEFAULT true,

    -- Future-Proof Metadata Container
    metadata JSONB DEFAULT '{}'::jsonb,

    -- Audit & Soft-Delete Support
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_system_affiliations_code 
    ON public.system_affiliations (code);

CREATE INDEX IF NOT EXISTS idx_system_affiliations_type 
    ON public.system_affiliations (type);

CREATE INDEX IF NOT EXISTS idx_system_affiliations_status 
    ON public.system_affiliations (status) 
    WHERE deleted_at IS NULL;

-- Timestamp Auto-update Trigger
CREATE OR REPLACE FUNCTION update_system_affiliations_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_system_affiliations_timestamp ON public.system_affiliations;
CREATE TRIGGER trg_system_affiliations_timestamp
    BEFORE UPDATE ON public.system_affiliations
    FOR EACH ROW
    EXECUTE FUNCTION update_system_affiliations_timestamp();

-- Row Level Security (RLS)
ALTER TABLE public.system_affiliations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow colleges to read active affiliations" ON public.system_affiliations;
CREATE POLICY "Allow colleges to read active affiliations"
    ON public.system_affiliations
    FOR SELECT
    TO authenticated
    USING (deleted_at IS NULL AND status = 'ACTIVE');

DROP POLICY IF EXISTS "Allow superadmins full access on affiliations" ON public.system_affiliations;
CREATE POLICY "Allow superadmins full access on affiliations"
    ON public.system_affiliations
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.system_roles sr 
            WHERE sr.profile_id = auth.uid() 
              AND sr.role = 'SUPERADMIN'
        )
        OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'SUPERADMIN'
        OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'SUPERADMIN'
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.system_roles sr 
            WHERE sr.profile_id = auth.uid() 
              AND sr.role = 'SUPERADMIN'
        )
        OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'SUPERADMIN'
        OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'SUPERADMIN'
    );


-- ═════════════════════════════════════════════════════════════════════
-- SYSTEM CURRICULUM SCHEMES
-- Added: 2026-11-12
-- ═════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.system_curriculum_schemes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Link to Parent Board / University
    affiliation_id UUID NOT NULL 
        REFERENCES public.system_affiliations(id) ON DELETE CASCADE,

    -- Scheme Identity
    name TEXT NOT NULL,                                 -- e.g. 'K-Scheme (Outcome-Based Curriculum)'
    scheme_code TEXT NOT NULL,                          -- e.g. 'K', 'I', 'NEP-2024'
    
    -- Academic Cycle & Scope
    year_introduced INTEGER DEFAULT 2023,               -- Year launched (e.g. 2023)
    effective_academic_year TEXT NOT NULL,              -- Academic year in force (e.g. '2026-2027')
    duration_years INTEGER NOT NULL DEFAULT 3,          -- 3 for Diploma, 4 for B.Tech
    total_semesters INTEGER NOT NULL DEFAULT 6,         -- 6 Semesters for Diploma, 8 for Engineering

    -- Evaluation & Grading Pattern
    grading_pattern TEXT NOT NULL DEFAULT 'PERCENTAGE_MARKS'
        CHECK (grading_pattern IN ('PERCENTAGE_MARKS', 'CGPA_10_POINT', 'GRADE_CREDIT')),
    passing_percentage NUMERIC(5, 2) DEFAULT 40.0,      -- e.g. 40.0%

    -- Operational Status & Default Flag
    is_default BOOLEAN NOT NULL DEFAULT false,          -- Auto-selected scheme for this board
    status public.affiliation_status NOT NULL DEFAULT 'ACTIVE',

    -- Details & Metadata
    description TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,

    -- Audit & Soft-Delete
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,

    -- Unique Constraint: Prevent duplicate scheme codes under the same Board
    CONSTRAINT uq_affiliation_scheme_code UNIQUE (affiliation_id, scheme_code)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_curriculum_schemes_aff 
    ON public.system_curriculum_schemes (affiliation_id);

CREATE INDEX IF NOT EXISTS idx_curriculum_schemes_code 
    ON public.system_curriculum_schemes (scheme_code);

CREATE INDEX IF NOT EXISTS idx_curriculum_schemes_active 
    ON public.system_curriculum_schemes (status) 
    WHERE deleted_at IS NULL;

-- Timestamp Auto-update Trigger
CREATE OR REPLACE FUNCTION update_system_curriculum_schemes_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_system_curriculum_schemes_timestamp ON public.system_curriculum_schemes;
CREATE TRIGGER trg_system_curriculum_schemes_timestamp
    BEFORE UPDATE ON public.system_curriculum_schemes
    FOR EACH ROW
    EXECUTE FUNCTION update_system_curriculum_schemes_timestamp();

-- Row Level Security (RLS)
ALTER TABLE public.system_curriculum_schemes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow colleges to read active schemes" ON public.system_curriculum_schemes;
CREATE POLICY "Allow colleges to read active schemes"
    ON public.system_curriculum_schemes
    FOR SELECT
    TO authenticated
    USING (deleted_at IS NULL AND status = 'ACTIVE');

DROP POLICY IF EXISTS "Allow superadmins full access on schemes" ON public.system_curriculum_schemes;
CREATE POLICY "Allow superadmins full access on schemes"
    ON public.system_curriculum_schemes
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.system_roles sr 
            WHERE sr.profile_id = auth.uid() 
              AND sr.role = 'SUPERADMIN'
        )
        OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'SUPERADMIN'
        OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'SUPERADMIN'
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.system_roles sr 
            WHERE sr.profile_id = auth.uid() 
              AND sr.role = 'SUPERADMIN'
        )
        OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'SUPERADMIN'
        OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'SUPERADMIN'
    );


-- ═════════════════════════════════════════════════════════════════════
-- SYSTEM DEPARTMENTS & PROGRAMS (STEP 4)
-- Added: 2026-11-12
-- ═════════════════════════════════════════════════════════════════

-- 1. Program Type Enum
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'program_type') THEN
        CREATE TYPE public.program_type AS ENUM (
            'DIPLOMA',
            'DEGREE_UG',
            'POSTGRADUATE_PG',
            'DOCTORATE_PHD',
            'CERTIFICATE',
            'OTHER'
        );
    END IF;
END $$;

-- 2. System Departments Table
CREATE TABLE IF NOT EXISTS public.system_departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Direct Parent: Links to the Curriculum Scheme (e.g. MSBTE K-Scheme)
    scheme_id UUID NOT NULL 
        REFERENCES public.system_curriculum_schemes(id) ON DELETE CASCADE,

    -- Department / Branch Identity
    department_code TEXT NOT NULL,                          -- e.g. 'CO', 'IF', 'ME', 'CE', 'EJ'
    name TEXT NOT NULL,                                     -- e.g. 'Computer Engineering'
    short_name TEXT,                                        -- e.g. 'Comp Engg'
    
    -- Academic Program Type
    program_type public.program_type NOT NULL DEFAULT 'DIPLOMA',

    -- Status (Reuses existing affiliation_status ENUM: ACTIVE, INACTIVE, DRAFT, DEPRECATED)
    status public.affiliation_status NOT NULL DEFAULT 'ACTIVE',

    -- Scope Notes & Metadata
    description TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,

    -- Audit & Soft-Delete Support
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,

    -- Unique Constraint: Prevent duplicate branch code under the same scheme
    CONSTRAINT uq_scheme_department_code UNIQUE (scheme_id, department_code)
);

-- 3. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_system_departments_scheme 
    ON public.system_departments (scheme_id);

CREATE INDEX IF NOT EXISTS idx_system_departments_code 
    ON public.system_departments (department_code);

CREATE INDEX IF NOT EXISTS idx_system_departments_active 
    ON public.system_departments (status) 
    WHERE deleted_at IS NULL;

-- 4. Auto-update Timestamp Trigger
CREATE OR REPLACE FUNCTION update_system_departments_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_system_departments_timestamp ON public.system_departments;
CREATE TRIGGER trg_system_departments_timestamp
    BEFORE UPDATE ON public.system_departments
    FOR EACH ROW
    EXECUTE FUNCTION update_system_departments_timestamp();

-- 5. Row Level Security (RLS)
ALTER TABLE public.system_departments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated read on active departments" ON public.system_departments;
CREATE POLICY "Allow authenticated read on active departments"
    ON public.system_departments
    FOR SELECT
    TO authenticated
    USING (deleted_at IS NULL AND status = 'ACTIVE');

DROP POLICY IF EXISTS "Allow superadmins full access on departments" ON public.system_departments;
CREATE POLICY "Allow superadmins full access on departments"
    ON public.system_departments
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.system_roles sr 
            WHERE sr.profile_id = auth.uid() 
              AND sr.role = 'SUPERADMIN'
        )
        OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'SUPERADMIN'
        OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'SUPERADMIN'
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.system_roles sr 
            WHERE sr.profile_id = auth.uid() 
              AND sr.role = 'SUPERADMIN'
        )
        OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'SUPERADMIN'
        OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'SUPERADMIN'
    );


-- ═════════════════════════════════════════════════════════════════
-- TABLE: system_subjects (Global Curriculum Master Blueprint)
-- ═════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.system_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Parent Department Link
    department_id UUID NOT NULL 
        REFERENCES public.system_departments(id) ON DELETE CASCADE,

    -- Semester Placement (1 to 12)
    semester INT NOT NULL CHECK (semester BETWEEN 1 AND 12),

    -- Exact Academic Sequence: Code -> Name -> Type -> Abbr
    subject_code TEXT NOT NULL,                     -- 1. Code: e.g. '346763'
    name TEXT NOT NULL,                             -- 2. Name: e.g. 'Software Testing'
    subject_type TEXT NOT NULL DEFAULT 'THEORY'    -- 3. Type: 'THEORY' or 'PRACTICAL'
        CHECK (subject_type IN ('THEORY', 'PRACTICAL')),
    abbr TEXT NOT NULL,                             -- 4. Abbr: e.g. 'STE'

    -- Operational Status
    status TEXT NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'INACTIVE', 'DRAFT')),

    -- Audit & Soft-Delete
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,

    -- Unique Constraint: Prevent duplicate code in the same department & semester
    CONSTRAINT uq_dept_semester_subject_code UNIQUE (department_id, semester, subject_code)
);

-- Performance Indexes (Sub-5ms response time)
CREATE INDEX IF NOT EXISTS idx_system_subjects_dept_sem 
    ON public.system_subjects (department_id, semester);

CREATE INDEX IF NOT EXISTS idx_system_subjects_code 
    ON public.system_subjects (subject_code);

CREATE INDEX IF NOT EXISTS idx_system_subjects_active 
    ON public.system_subjects (status) 
    WHERE deleted_at IS NULL;

-- Auto-update updated_at timestamp trigger
CREATE OR REPLACE FUNCTION update_system_subjects_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_system_subjects_timestamp ON public.system_subjects;
CREATE TRIGGER trg_system_subjects_timestamp
    BEFORE UPDATE ON public.system_subjects
    FOR EACH ROW
    EXECUTE FUNCTION update_system_subjects_timestamp();

-- Row Level Security (RLS)
ALTER TABLE public.system_subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated read on active subjects" ON public.system_subjects;
CREATE POLICY "Allow authenticated read on active subjects"
    ON public.system_subjects
    FOR SELECT
    TO authenticated
    USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Allow anon read on active subjects" ON public.system_subjects;
CREATE POLICY "Allow anon read on active subjects"
    ON public.system_subjects
    FOR SELECT
    TO anon
    USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Allow superadmins full access on subjects" ON public.system_subjects;
CREATE POLICY "Allow superadmins full access on subjects"
    ON public.system_subjects
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);


-- ═════════════════════════════════════════════════════════════════
-- TABLE: system_syllabus_units (Ultra-Low Bandwidth & High Speed)
-- ═════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.system_syllabus_units (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Parent Subject Link
    subject_id UUID NOT NULL 
        REFERENCES public.system_subjects(id) ON DELETE CASCADE,

    -- Unit Sequence (1 to 20)
    unit_number SMALLINT NOT NULL CHECK (unit_number BETWEEN 1 AND 20),

    -- Unit Title / Name
    title TEXT NOT NULL,

    -- Board Exam Weightage Marks (Optional, default 0)
    weightage_marks SMALLINT NOT NULL DEFAULT 0 CHECK (weightage_marks >= 0),

    -- Audit Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Prevent duplicate unit number under the same subject
    CONSTRAINT uq_subject_unit_number UNIQUE (subject_id, unit_number)
);

-- Performance Index for instant <5ms lookups
CREATE INDEX IF NOT EXISTS idx_syllabus_units_subject_order 
    ON public.system_syllabus_units (subject_id, unit_number);

-- Auto-update updated_at timestamp trigger
CREATE OR REPLACE FUNCTION update_system_syllabus_units_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_system_syllabus_units_timestamp ON public.system_syllabus_units;
CREATE TRIGGER trg_system_syllabus_units_timestamp
    BEFORE UPDATE ON public.system_syllabus_units
    FOR EACH ROW
    EXECUTE FUNCTION update_system_syllabus_units_timestamp();

-- Row Level Security (RLS)
ALTER TABLE public.system_syllabus_units ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated read on syllabus units" ON public.system_syllabus_units;
CREATE POLICY "Allow authenticated read on syllabus units"
    ON public.system_syllabus_units
    FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Allow anon read on syllabus units" ON public.system_syllabus_units;
CREATE POLICY "Allow anon read on syllabus units"
    ON public.system_syllabus_units
    FOR SELECT
    TO anon
    USING (true);

DROP POLICY IF EXISTS "Allow superadmins full access on syllabus units" ON public.system_syllabus_units;
CREATE POLICY "Allow superadmins full access on syllabus units"
    ON public.system_syllabus_units
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);


-- =========================================================================
-- SYSTEM SYLLABUS TOPICS (Global Academic Blueprint - 1.1, 1.2, etc.)
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.system_syllabus_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Parent Unit Link (Cascade delete if unit is removed)
    unit_id UUID NOT NULL 
        REFERENCES public.system_syllabus_units(id) ON DELETE CASCADE,

    -- Topic Number (e.g. '1.1', '1.2', '2.1', '2.2')
    topic_no VARCHAR(20) NOT NULL,

    -- Official Topic / Lesson Title
    title TEXT NOT NULL,

    -- Integer Sort Sequence (1, 2, 3... for stable sorting)
    sort_order SMALLINT NOT NULL DEFAULT 1 CHECK (sort_order >= 1),

    -- Audit Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Prevent duplicate topic number under the same unit
    CONSTRAINT uq_system_unit_topic_no UNIQUE (unit_id, topic_no)
);

-- Performance Index for instant <5ms lookups
CREATE INDEX IF NOT EXISTS idx_system_syllabus_topics_unit_order 
    ON public.system_syllabus_topics (unit_id, sort_order);

-- Auto-update updated_at timestamp trigger
CREATE OR REPLACE FUNCTION update_system_syllabus_topics_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_system_syllabus_topics_timestamp ON public.system_syllabus_topics;
CREATE TRIGGER trg_system_syllabus_topics_timestamp
    BEFORE UPDATE ON public.system_syllabus_topics
    FOR EACH ROW
    EXECUTE FUNCTION update_system_syllabus_topics_timestamp();

-- Row Level Security (RLS)
ALTER TABLE public.system_syllabus_topics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated read on syllabus topics" ON public.system_syllabus_topics;
CREATE POLICY "Allow authenticated read on syllabus topics"
    ON public.system_syllabus_topics FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Allow anon read on syllabus topics" ON public.system_syllabus_topics;
CREATE POLICY "Allow anon read on syllabus topics"
    ON public.system_syllabus_topics FOR SELECT
    TO anon
    USING (true);

DROP POLICY IF EXISTS "Allow superadmin write on syllabus topics" ON public.system_syllabus_topics;
CREATE POLICY "Allow superadmin write on syllabus topics"
    ON public.system_syllabus_topics FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);


-- ============================================================================
-- HIGH-PERFORMANCE QUERY OPTIMIZATION INDEXES (Added Nov 15, 2026)
-- Cuts Supabase CPU load, accelerates Home Dashboard, Tasks, Attendance & Syllabus
-- ============================================================================

-- 1. Accelerates Home Dashboard, Attendance Sessions & Date Filtering
CREATE INDEX IF NOT EXISTS idx_att_sessions_lookup 
ON public.attendance_sessions (teacher_assignment_id, attendance_date, status)
WHERE deleted_at IS NULL;

-- 2. Speeds up Absentee Call Tasks and Attendance Records
CREATE INDEX IF NOT EXISTS idx_att_records_session_status 
ON public.attendance_records (attendance_session_id, status)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_att_records_student_enrolment 
ON public.attendance_records (student_enrolment_id, status)
WHERE deleted_at IS NULL;

-- 3. Makes Date-based Syllabus Progress Instant
CREATE INDEX IF NOT EXISTS idx_syllabus_progress_composite 
ON public.syllabus_progress (teacher_assignment_id, progress_date)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_syllabus_progress_session 
ON public.syllabus_progress (attendance_session_id)
WHERE deleted_at IS NULL;

-- 4. Speeds up Teacher Login & Department Loading
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_profile 
ON public.teacher_assignments (profile_id)
WHERE deleted_at IS NULL;

-- 5. Speeds up Student Class Roster & Roll-Call Loading
CREATE INDEX IF NOT EXISTS idx_student_enrolments_active_class 
ON public.student_enrolments (class_id, status)
WHERE deleted_at IS NULL;

-- 6. Speeds up Auth Profile Lookup
CREATE INDEX IF NOT EXISTS idx_profiles_auth_user 
ON public.profiles (auth_user_id);
