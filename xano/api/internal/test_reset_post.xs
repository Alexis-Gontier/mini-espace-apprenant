query "test/reset" verb=POST {
  api_group = "internal"
  auth = "none"
  input {
  }
  stack {
    function.run "require_internal_key" as $internal_key_ok

    // Uniquement le user de test : jamais un vrai apprenant.
    db.get "user" {
      field_name = "email"
      field_value = "test@example.com"
    } as $user

    precondition ($user != null) {
      error_type = "notfound"
      error = "Test user not found"
    }

    db.query "module_completion" {
      where = $db.module_completion.user_id == $user.id
    } as $completions

    foreach ($completions) {
      each as $completion {
        db.del "module_completion" {
          field_name = "id"
          field_value = $completion.id
        }
      }
    }

    db.query "enrollment" {
      where = $db.enrollment.user_id == $user.id
    } as $enrollments

    foreach ($enrollments) {
      each as $enrollment {
        db.edit "enrollment" {
          field_name = "id"
          field_value = $enrollment.id
          data = {status: "active", completed_at: null}
        } as $reset_enrollment
      }
    }
  }
  response = {reset: true, deleted_completions: $completions|count}
  guid = "J--gQRkGQn9bzsSxIuC7IjpPQFs"
}
