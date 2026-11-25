query "auth/login" verb=POST {
  api_group = "app"
  auth = "none"
  input {
    email email filters=trim|lower
    text password { sensitive = true }
  }
  stack {
    db.get "user" {
      field_name = "email"
      field_value = $input.email
    } as $user

    precondition ($user != null && $user.password != null) {
      error_type = "unauthorized"
      error = "Invalid credentials"
    }

    security.check_password {
      text_password = $input.password
      hash_password = $user.password
    } as $is_valid

    precondition ($is_valid) {
      error_type = "unauthorized"
      error = "Invalid credentials"
    }

    security.create_auth_token {
      table = "user"
      id = $user.id
      extras = {}
      expiration = 604800
    } as $token
  }
  response = {authToken: $token}
  guid = "s-VXh6Coh3gSVj3PcTgzpi72834"
}
