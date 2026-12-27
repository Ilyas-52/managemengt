export const normalizePersonName = (v?: string | null) =>
  String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();

export const matchExamResultForStudent = (student: any, results: any[] = []) => {
  const fullName = normalizePersonName(
    `${student?.first_name || student?.firstName || ''} ${student?.last_name || student?.lastName || ''}`
  );
  const cin = String(student?.cin || student?.candidate_card?.cin || '').trim().toUpperCase();

  return results.find((r: any) => {
    const sameId = student?.id && r?.student_id && String(r.student_id) === String(student.id);
    const sameName = fullName && normalizePersonName(r?.student_name || r?.studentName) === fullName;
    const sameCin = cin && String(r?.cin || '').trim().toUpperCase() === cin;
    return sameId || sameName || sameCin;
  });
};