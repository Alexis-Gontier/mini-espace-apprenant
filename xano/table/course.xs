table "course" {
  auth = false
  schema {
    int id
    timestamp created_at?=now
    text slug filters=trim|lower
    text title
    text description
  }
  index = [
    {type: "primary", field: [{name: "id"}]}
    {type: "btree|unique", field: [{name: "slug"}]}
  ]
  guid = "P1A8QHZ18ovzlaC_nSGrHFFjkgQ"
}
