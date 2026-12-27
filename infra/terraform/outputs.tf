output "vpc_id" {
  description = "Created VPC ID"
  value       = aws_vpc.ope_vpc.id
}

output "app_host_public_ip" {
  description = "Public IP of Order Processing Engine host"
  value       = aws_instance.ope_server.public_ip
}
