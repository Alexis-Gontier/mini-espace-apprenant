query "me/courses" verb=GET {
  api_group = "app"
  auth = "user"
  input {
  }
  stack {
    db.query "enrollment" {
      where = $db.enrollment.user_id == $auth.id
      sort = {enrolled_at: "asc"}
    } as $enrollments

    var $courses {
      value = []
    }

    foreach ($enrollments) {
      each as $enrollment {
        db.get "course" {
          field_name = "id"
          field_value = $enrollment.course_id
        } as $course

        function.run "enrollment_progress" {
          input = {user_id: $auth.id, course_id: $course.id}
        } as $progress

        var.update $courses {
          value = $courses|push:{
            id         : $course.id
            slug       : $course.slug
            title      : $course.title
            description: $course.description
            progress   : $progress
            status     : $enrollment.status
          }
        }
      }
    }
  }
  response = $courses
  guid = "eXoqypofwyTRG8vyxggcRjL2UE4"
}
