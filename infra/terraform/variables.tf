variable "project_name" {
  description = "Project prefix for infrastructure resources"
  type        = string
  default     = "order-processing-engine"
}

variable "aws_region" {
  description = "AWS deployment region"
  type        = string
  default     = "ap-southeast-1"
}

variable "vpc_cidr" {
  description = "CIDR block for VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "public_subnet_cidr" {
  description = "CIDR block for public subnet"
  type        = string
  default     = "10.0.1.0/24"
}

variable "instance_ami" {
  description = "Ubuntu 22.04 AMI ID for target region"
  type        = string
}

variable "instance_type" {
  description = "EC2 instance size"
  type        = string
  default     = "t3.medium"
}

variable "ssh_allowed_cidr" {
  description = "CIDR block allowed for SSH and admin UIs"
  type        = string
  default     = "203.0.113.0/24"
}
