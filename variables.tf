variable "agent_name" {
  description = "The agent's name in the workspace."
  type        = string
  default     = "Cloud Run Assistant"
}

variable "model_provider_id" {
  description = "The model provider the agent runs on. The default is the \"Subako\" provider in the Japan region."
  type        = string
  default     = "01a17bc6-1f73-7460-92fd-dc9b270f1e4e"
}

variable "allowed_origins" {
  description = "Browser origins the agent's sessions answer: the Cloud Run service's URL."
  type        = set(string)
  default     = []
}

variable "service_account_email" {
  description = "The service account the Cloud Run service runs as."
  type        = string
}

variable "audience" {
  description = "The `aud` the backend asks Google for: the Subako server's URL."
  type        = string
  default     = "https://api.jp.cloud.subako.ai"
}
