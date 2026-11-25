query "courses/{slug}" verb=GET {
  api_group = "app"
  auth = "user"
  input {
    text slug filters=trim|lower
  }
  stack {
    db.get "course" {
      field_name = "slug"
      field_value = $input.slug
    } as $course

    precondition ($course != null) {
      error_type = "notfound"
      error = "Course not found"
    }

    db.query "enrollment" {
      where = $db.enrollment.user_id == $auth.id && $db.enrollment.course_id == $course.id
      return = {type: "single"}
    } as $enrollment

    precondition ($enrollment != null) {
      error_type = "accessdenied"
      error = "Not enrolled"
    }

    db.query "module" {
      where = $db.module.course_id == $course.id
      sort = {position: "asc"}
    } as $modules

    db.query "module_completion" {
      where = $db.module_completion.user_id == $auth.id
    } as $completions

    var $module_list {
      value = []
    }

    foreach ($modules) {
      each as $module {
        var.update $module_list {
          value = $module_list|push:{
            id       : $module.id
            position : $module.position
            title    : $module.title
            content  : $module.content
            completed: $completions|some:$$.module_id == $module.id
          }
        }
      }
    }

    function.run "enrollment_progress" {
      input = {user_id: $auth.id, course_id: $course.id}
    } as $progress
  }
  response = {
    id         : $course.id
    slug       : $course.slug
    title      : $course.title
    description: $course.description
    progress   : $progress
    status     : $enrollment.status
    modules    : $module_list
  }
  guid = "ArYpsqWXiPRinwtO7YareYc2gwA"
}
