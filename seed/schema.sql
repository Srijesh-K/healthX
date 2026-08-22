CREATE DATABASE IF NOT EXISTS hospital_availability;
USE hospital_availability;

CREATE TABLE IF NOT EXISTS hos_hospitals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  address VARCHAR(255),
  latitude DECIMAL(10, 7) NOT NULL,
  longitude DECIMAL(10, 7) NOT NULL,
  phone VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hos_users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NULL,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('hospital_staff', 'dispatcher', 'admin') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (hospital_id) REFERENCES hos_hospitals(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS hos_resources (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  resource_type ENUM('general_bed', 'icu_bed', 'ventilator', 'ambulance') NOT NULL,
  total_count INT NOT NULL DEFAULT 0,
  available_count INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (hospital_id) REFERENCES hos_hospitals(id) ON DELETE CASCADE,
  UNIQUE KEY unique_hospital_resource (hospital_id, resource_type)
);

CREATE TABLE IF NOT EXISTS hos_resource_update_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  resource_id INT NOT NULL,
  changed_by INT NOT NULL,
  previous_available INT NOT NULL,
  new_available INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (resource_id) REFERENCES hos_resources(id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES hos_users(id)
);

CREATE TABLE IF NOT EXISTS hos_referral_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  requested_by INT NOT NULL,
  patient_note VARCHAR(255),
  resource_type ENUM('general_bed', 'icu_bed', 'ventilator', 'ambulance') NOT NULL,
  criticality ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'medium',
  origin_lat DECIMAL(10,7),
  origin_lng DECIMAL(10,7),
  target_hospital_id INT NOT NULL,
  status ENUM('pending', 'accepted', 'rejected', 'expired', 'escalated') NOT NULL DEFAULT 'pending',
  escalation_level INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP NULL,
  FOREIGN KEY (requested_by) REFERENCES hos_users(id),
  FOREIGN KEY (target_hospital_id) REFERENCES hos_hospitals(id)
);

CREATE TABLE IF NOT EXISTS hos_referral_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  referral_id INT NOT NULL,
  hospital_id INT NOT NULL,
  status ENUM('pending', 'accepted', 'rejected', 'expired') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (referral_id) REFERENCES hos_referral_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (hospital_id) REFERENCES hos_hospitals(id)
);
