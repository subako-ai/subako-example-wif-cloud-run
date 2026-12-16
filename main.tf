terraform {
  required_version = ">= 1.5"

  required_providers {
    subako = {
      source  = "subako-ai/subako"
      version = "~> 0.2.11"
    }
  }
}

# Uses the Subako CLI's credential and the workspace `subako workspace use`
# selected. Set SUBAKO_WORKSPACE to pin another one, and SUBAKO_TOKEN to use an
# API key instead.
provider "subako" {}

resource "subako_agent" "assistant" {
  name              = var.agent_name
  model_provider_id = var.model_provider_id

  system_prompt = <<-EOT
    You are a helpful assistant on a demo page. Answer in the language the person writes in,
    briefly and plainly.
  EOT

  model = {
    openai_responses = {
      name             = "sparrow"
      max_tokens       = 16000
      context_window   = 400000
      reasoning_effort = "low"
    }
  }

  # The page opens its session from the browser, so the agent has to allow its origin.
  allowed_origins = var.allowed_origins
}
