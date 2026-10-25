// In-memory data store.
// Everything lives in these arrays only while the server is running.
// Restarting the server resets the data back to these sample records.

const db = {
  students: [
    { id: 1, rollNo: '241828', name: 'Shahrukh Kaleem', email: 'shahrukh@au.edu.pk', phone: '0312-3456789', className: 'BSCS-V-B', semester: 5 },
    { id: 2, rollNo: '241790', name: 'Abdullah Khan', email: 'abdullah@au.edu.pk', phone: '0300-1112233', className: 'BSCS-V-B', semester: 5 },
    { id: 3, rollNo: '241804', name: 'Ayesha Siddiqui', email: 'ayesha@au.edu.pk', phone: '0345-1234567', className: 'BSCS-V-A', semester: 5 }
  ],
  teachers: [
    { id: 1, name: 'Mr Hafiz Obaid Ullah Khan', email: 'obaid@au.edu.pk', phone: '051-9262557', department: 'Computer Science', subject: 'Full Stack Web Development' },
    { id: 2, name: 'Dr Mehdi Hassan', email: 'mehdi@au.edu.pk', phone: '051-9262558', department: 'Computer Science', subject: 'Design and Analysis of Algorithms' },
    { id: 3, name: 'Ms Warda Aslam', email: 'warda@au.edu.pk', phone: '051-9262559', department: 'Computer Science', subject: 'Operating Systems' }
  ],
  attendance: [
    { id: 1, studentId: 1, teacherId: 1, course: 'Full Stack Web Development', date: '2026-10-20', status: 'present' },
    { id: 2, studentId: 2, teacherId: 1, course: 'Full Stack Web Development', date: '2026-10-20', status: 'absent' },
    { id: 3, studentId: 1, teacherId: 2, course: 'Design and Analysis of Algorithms', date: '2026-10-21', status: 'late' }
  ],
  marks: [
    { id: 1, studentId: 1, teacherId: 1, course: 'Full Stack Web Development', assessment: 'quiz', obtained: 9, total: 10 },
    { id: 2, studentId: 2, teacherId: 1, course: 'Full Stack Web Development', assessment: 'quiz', obtained: 7, total: 10 },
    { id: 3, studentId: 1, teacherId: 2, course: 'Design and Analysis of Algorithms', assessment: 'mid', obtained: 22, total: 30 }
  ]
};

// next id for each collection (ids are never reused after a delete)
const counters = Object.fromEntries(
  Object.entries(db).map(([name, rows]) => [name, Math.max(0, ...rows.map((r) => r.id)) + 1])
);

function nextId(collection) {
  return counters[collection]++;
}

module.exports = { db, nextId };
