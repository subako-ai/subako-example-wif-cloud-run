output "agent_id" {
  value = subako_agent.assistant.id
}

output "agent_version" {
  value = subako_agent.assistant.version
}

output "federation_rule_id" {
  value = subako_federation_rule.backend.id
}
