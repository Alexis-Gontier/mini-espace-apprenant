query "modules/{module_id}/complete" verb=POST {
  api_group = "app"
  auth = "user"
  input {
    int module_id
  }
  stack {
    db.get "module" {
      field_name = "id"
      field_value = $input.module_id
    } as $module

    precondition ($module != null) {
      error_type = "notfound"
      error = "Module not found"
    }

    db.query "enrollment" {
      where = $db.enrollment.user_id == $auth.id && $db.enrollment.course_id == $module.course_id
      return = {type: "single"}
    } as $enrollment

    precondition ($enrollment != null) {
      error_type = "accessdenied"
      error = "Not enrolled"
    }

    db.query "module_completion" {
      where = $db.module_completion.user_id == $auth.id && $db.module_completion.module_id == $module.id
      return = {type: "exists"}
    } as $already_done

    var $created {
      value = false
    }

    conditional {
      if (!$already_done) {
        // Double clic : l'index unique (user_id, module_id) rejette le 2e insert.
        try_catch {
          try {
            db.add "module_completion" {
              data = {user_id: $auth.id, module_id: $module.id, completed_at: now}
            } as $completion

            var.update $created {
              value = true
            }
          }

          catch {
            // On n'absorbe que le doublon : toute autre erreur d'insert remonte.
            db.query "module_completion" {
              where = $db.module_completion.user_id == $auth.id && $db.module_completion.module_id == $module.id
              return = {type: "exists"}
            } as $exists_after_error

            precondition ($exists_after_error) {
              error = "Could not save module completion"
            }
          }
        }
      }
    }

    function.run "enrollment_progress" {
      input = {user_id: $auth.id, course_id: $module.course_id}
    } as $progress

    var $course_completed {
      value = $progress >= 100
    }

    conditional {
      if ($course_completed && $enrollment.status != "completed") {
        db.edit "enrollment" {
          field_name = "id"
          field_value = $enrollment.id
          data = {status: "completed", completed_at: now}
        } as $updated_enrollment
      }
    }

    var $webhook_url {
      value = $env.MAKE_PROGRESS_WEBHOOK_URL ?? ""
    }

    conditional {
      if ($created && (($enrollment.airtable_record_id ?? "")|strlen) > 0 && ($webhook_url|strlen) > 0) {
        // Un échec du webhook ne doit jamais faire échouer la requête de l'apprenant.
        try_catch {
          try {
            api.request {
              url = $webhook_url
              method = "POST"
              params = {
                enrollment_airtable_record_id: $enrollment.airtable_record_id
                progress                     : $progress
                course_completed             : $course_completed
                completed_at                 : now
              }
              headers = ["Content-Type: application/json"]
              timeout = 3
            } as $webhook_result
          }

          catch {
            debug.log {
              value = "Make webhook failed"
            }
          }
        }
      }
    }
  }
  response = {progress: $progress, course_completed: $course_completed, created: $created}
  guid = "c92tVABVJ5VmdpqjGzui9OnqmjU"
}
