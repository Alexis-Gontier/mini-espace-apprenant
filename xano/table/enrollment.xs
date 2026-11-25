table "enrollment" {
  auth = false
  schema {
    int id
    int user_id {
      table = "user"
    }
    int course_id {
      table = "course"
    }
    enum status?="active" {
      values = ["active", "completed"]
    }
    timestamp enrolled_at?=now
    timestamp? completed_at?
    text? airtable_record_id?
  }
  index = [
    {type: "primary", field: [{name: "id"}]}
    {type: "btree|unique", field: [{name: "user_id"}, {name: "course_id"}]}
  ]
  guid = "D3DxV3dMBPE7RCM14C80NmPPgEo"
}
