function "require_internal_key" {
  description = "Rejette (401) toute requête dont le header X-Internal-Key ne correspond pas à INTERNAL_KEY. Refuse aussi tout si INTERNAL_KEY n'est pas configurée."
  input {
  }
  stack {
    var $expected {
      value = $env.INTERNAL_KEY ?? ""
    }

    var $received {
      value = ($env.$http_headers|get:"x-internal-key") ?? ($env.$http_headers|get:"X-Internal-Key") ?? ""
    }

    precondition (($expected|strlen) > 0 && $received == $expected) {
      error_type = "unauthorized"
      error = "Invalid internal key"
    }
  }
  response = true
  guid = "2fP7VDlum53scgINsWv4UE2qWlM"
}
