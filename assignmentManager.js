// assignmentManager.js - Notes for self for exam
// =============================================================
// Mini Project 3 — Assignment Manager - Munadir
// Goal: Implements an asynchronous assignment management system using:
// - Classes & Encapsulation
// - Observer Pattern
// - Async logic (setTimeout, Promise.all)
// - Student/Assignment/ClassList interactions
// =============================================================
 
// ===========================
// Assignment Class
// ===========================
//  a single assignment with:
// - assignmentName
// - private grade (#grade)
// - status: "released", "working", "submitted", "pass", "fail", "final reminder"
class Assignment {
  #grade = null; // Private grade field

  constructor(assignmentName) {
    this.assignmentName = assignmentName;
    this.status = 'released'; // default when created
  }
  // Sets the grade and updates pass/fail status
  setGrade(grade) {
    this.#grade = grade;
    // Pass if > 50, fail otherwise
    this.status = grade > 50 ? 'pass' : 'fail';
  }
  // Allows Student/ClassList to retrieve grade
  getGrade() {
    return this.#grade;
  }
}
// ===========================
// Observer Class
// ===========================
// Observer Pattern is used to print notifications whenever
// a student's assignment status changes.
// Each notify() call outputs a formatted console message.
class Observer {
  notify(studentName, assignmentName, status) {
    console.log(`Observer → ${studentName} ${this._formatMessage(status, assignmentName)}.`);
  }

  // Converts event types into human-readable messages
  _formatMessage(status, assignmentName) {
    const messages = {
      'released': `${assignmentName} has been released`,
      'working': `is working on ${assignmentName}`,
      'submitted': `has submitted ${assignmentName}`,
      'pass': `has passed ${assignmentName}`,
      'fail': `has failed ${assignmentName}`,
      'final reminder': `final reminder for ${assignmentName}`
    };

    return messages[status] || `${assignmentName} status: ${status}`;
  }
}
// ===========================
// Student Class
// ===========================
// each student and manages:
// - personal info
// - assignment list
// - asynchronous work → submit → grade flow
// - notifying observer whenever things change
class Student {
  constructor(fullName, email, observer) {
    this.fullName = fullName;
    this.email = email;
    this.assignmentStatuses = []; // array of Assignment objects
    this.observer = observer;

    // Track active timers from startWorking()
    this._workingTimeouts = new Map();
  }

  // Update student name/email
  setFullName(name) { this.fullName = name; }
  setEmail(email) { this.email = email; }

  // Creates assignment (released) OR sets grade (pass/fail)
  updateAssignmentStatus(name, grade = null) {
    const existingAssignment = this.assignmentStatuses.find(
      a => a.assignmentName === name
    );

    if (!existingAssignment) {
      // Assignment not created yet → create as "released"
      const newAssignment = new Assignment(name);
      this.assignmentStatuses.push(newAssignment);
      this.observer.notify(this.fullName, name, 'released');
    } 
    
    else if (grade !== null) {
      // Existing assignment, apply grade
      existingAssignment.setGrade(grade);
      this.observer.notify(this.fullName, name, existingAssignment.status);
    }
  }

  // Returns readable assignment status OR "Hasn't been assigned"
  getAssignmentStatus(assignmentName) {
    const assignment = this.assignmentStatuses.find(
      a => a.assignmentName === assignmentName
    );

    if (!assignment) return "Hasn't been assigned";

    return assignment.status.charAt(0).toUpperCase() + assignment.status.slice(1);
  }

  // Student begins working → status becomes "working"
  // → automatically submits after 500 ms unless reminder interrupts
  startWorking(assignmentName) {
    const assignment = this.assignmentStatuses.find(
      a => a.assignmentName === assignmentName
    );

    // Only proceed if assignment exists + is released
    if (assignment && assignment.status === 'released') {
      assignment.status = 'working';
      this.observer.notify(this.fullName, assignmentName, 'working');

      // Auto-submit timer
      const timerId = setTimeout(() => {
        this.submitAssignment(assignmentName);
        this._workingTimeouts.delete(assignmentName);
      }, 500);

      this._workingTimeouts.set(assignmentName, timerId);
    }
  }

  // Submits assignment → schedules auto-grading after 500ms
  submitAssignment(assignmentName) {
    const assignment = this.assignmentStatuses.find(
      a => a.assignmentName === assignmentName
    );

    // Ignore if assignment already graded/passed/failed
    if (!assignment || assignment.status === 'submitted' ||
        assignment.status === 'pass' || assignment.status === 'fail') {
      return;
    }

    // Cancel pending timer from startWorking()
    if (this._workingTimeouts.has(assignmentName)) {
      clearTimeout(this._workingTimeouts.get(assignmentName));
      this._workingTimeouts.delete(assignmentName);
    }

    assignment.status = 'submitted';
    this.observer.notify(this.fullName, assignmentName, 'submitted');

    // Auto-grade after 500ms asynchronously
    setTimeout(() => {
      const randomGrade = Math.floor(Math.random() * 101);
      assignment.setGrade(randomGrade);
      this.observer.notify(this.fullName, assignmentName, assignment.status);
    }, 500);
  }

  // Calculates average grade across graded assignments
  getGrade() {
    const graded = this.assignmentStatuses.filter(a => a.getGrade() !== null);
    if (graded.length === 0) return 0;

    const sum = graded.reduce((total, a) => total + a.getGrade(), 0);
    return sum / graded.length;
  }
}
// ===========================
// ClassList Class
// ===========================
// all students and manages:
// - add/remove/find student
// - releasing assignments (parallel)
// - checking outstanding work
// - sending reminders & forcing early submission
class ClassList {
  constructor(observer) {
    this.students = [];
    this.observer = observer;
  }

  addStudent(student) {
    this.students.push(student);
    console.log(`${student.fullName} has been added to the classlist.`);
  }

  removeStudent(studentName) {
    this.students = this.students.filter(s => s.fullName !== studentName);
  }

  findStudentByName(name) {
    return this.students.find(s => s.fullName === name);
  }

  // Returns students who have not submitted:
  // - A specific assignment, OR
  // - Any assignment (if assignmentName omitted)
  findOutstandingAssignments(assignmentName = null) {
    if (assignmentName) {
      return this.students
        .filter(student => {
          const assignment = student.assignmentStatuses.find(
            a => a.assignmentName === assignmentName
          );

          return !assignment ||
                 (assignment.status !== 'submitted' &&
                  assignment.status !== 'pass' &&
                  assignment.status !== 'fail');
        })
        .map(s => s.fullName);
    } 
    
    else {
      // Without assignment name → return students with ANY released/working assignment
      return this.students
        .filter(student => {
          return student.assignmentStatuses.some(
            a => a.status === 'released' || a.status === 'working'
          );
        })
        .map(s => s.fullName);
    }
  }

  // Releases assignments to every student using Promise.all (parallel)
  async releaseAssignmentsParallel(assignmentNames) {
    const releasePromises = this.students.map(student => {
      return Promise.all(
        assignmentNames.map(name => {
          return new Promise(resolve => {
            student.updateAssignmentStatus(name);
            resolve();
          });
        })
      );
    });

    await Promise.all(releasePromises);
  }

  // Sends final reminder → forces early submission
  sendReminder(assignmentName) {
    this.students.forEach(student => {
      const assignment = student.assignmentStatuses.find(
        a => a.assignmentName === assignmentName
      );

      // Only remind if not submitted/graded yet
      if (assignment &&
          assignment.status !== 'submitted' &&
          assignment.status !== 'pass' &&
          assignment.status !== 'fail') {

        assignment.status = 'final reminder';
        this.observer.notify(student.fullName, assignmentName, 'final reminder');

        // Force immediate submission
        student.submitAssignment(assignmentName);
      }
    });
  }
}
// ===========================
// Make classes importable by Gradescope
// ===========================
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Assignment, Observer, Student, ClassList };
}
// ===========================
// Example Usage (ONLY runs if you run the file directly)
// node assignmentManager.js
// ===========================
if (typeof require !== 'undefined' && require.main === module) {
  const observer = new Observer();
  const classList = new ClassList(observer);

  const s1 = new Student("Alice Smith", "alice@example.com", observer);
  const s2 = new Student("Bob Jones", "bob@example.com", observer);

  classList.addStudent(s1);
  classList.addStudent(s2);

  classList.releaseAssignmentsParallel(["A1", "A2"]).then(() => {
    s1.startWorking("A1");
    s2.startWorking("A2");

    setTimeout(() => classList.sendReminder("A1"), 200);
  });
}
