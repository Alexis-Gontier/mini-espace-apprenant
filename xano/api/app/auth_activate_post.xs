query "auth/activate" verb=POST {
  api_group = "app"
  auth = "none"
  input {
    text token filters=trim
    text password { sensitive = true }
  }
  stack {
    precondition (($input.password|strlen) >= 8) {
      error_type = "inputerror"
      error = "Password must be at least 8 characters"
    }

    db.get "user" {
      field_name = "activation_token"
      field_value = $input.token
    } as $user

    precondition ($user != null && $user.activation_expires_at > now) {
      error_type = "inputerror"
      error = "Invalid or expired activation link"
    }

    db.edit "user" {
      field_name = "id"
      field_value = $user.id
      data = {
        password             : $input.password
        activation_token     : null
        activation_expires_at: null
      }
    } as $activated

    security.create_auth_token {
      table = "user"
      id = $activated.id
      extras = {}
      expiration = 604800
    } as $token
  }
  response = {authToken: $token}
  guid = "XrZQONZcVG8_8B66ZaJJNlhywIw"
}
