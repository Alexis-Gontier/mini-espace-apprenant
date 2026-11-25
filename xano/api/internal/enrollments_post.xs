query "enrollments" verb=POST {
  api_group = "internal"
  auth = "none"
  input {
    email email filters=trim|lower
    text first_name filters=trim
    text last_name filters=trim
    text course_slug filters=trim|lower
    text? airtable_record_id?
  }
  stack {
    function.run "require_internal_key" as $internal_key_ok

    precondition ((($env.FRONT_URL ?? "")|strlen) > 0) {
      error = "FRONT_URL is not configured"
    }

    var $has_airtable_id {
      value = (($input.airtable_record_id ?? "")|strlen) > 0
    }

    db.get "course" {
      field_name = "slug"
      field_value = $input.course_slug
    } as $course

    precondition ($course != null) {
      error_type = "notfound"
      error = "Course not found"
    }

    db.get "user" {
      field_name = "email"
      field_value = $input.email
    } as $user

    conditional {
      if ($user == null) {
        db.add "user" {
          data = {
            email     : $input.email
            first_name: $input.first_name
            last_name : $input.last_name
          }
        } as $new_user

        var.update $user {
          value = $new_user
        }
      }
    }

    db.query "enrollment" {
      where = $db.enrollment.user_id == $user.id && $db.enrollment.course_id == $course.id
      return = {type: "single"}
    } as $enrollment

    conditional {
      if ($enrollment == null) {
        db.add "enrollment" {
          data = {
            user_id           : $user.id
            course_id         : $course.id
            status            : "active"
            enrolled_at       : now
            airtable_record_id: $input.airtable_record_id
          }
        } as $new_enrollment

        var.update $enrollment {
          value = $new_enrollment
        }
      }

      elseif ($has_airtable_id) {
        db.edit "enrollment" {
          field_name = "id"
          field_value = $enrollment.id
          data = {airtable_record_id: $input.airtable_record_id}
        } as $edited_enrollment
      }
    }

    conditional {
      if ($has_airtable_id) {
        db.edit "user" {
          field_name = "id"
          field_value = $user.id
          data = {airtable_record_id: $input.airtable_record_id}
        } as $edited_user
      }
    }

    var $activation_url {
      value = null
    }

    conditional {
      if ($user.password == null) {
        // Nouveau lien à chaque provisionnement tant que le compte n'est pas activé.
        security.create_uuid as $activation_token

        db.edit "user" {
          field_name = "id"
          field_value = $user.id
          data = {
            activation_token     : $activation_token
            activation_expires_at: now|transform_timestamp:"+7 days"
          }
        } as $user_with_token

        var.update $activation_url {
          value = $env.FRONT_URL ~ "/activate?token=" ~ $activation_token
        }
      }
    }
  }
  response = {
    user_id       : $user.id
    enrollment_id : $enrollment.id
    activation_url: $activation_url
  }
  guid = "Bz-hsQzXCMb1TDJjbV360s0ZyxM"
}
