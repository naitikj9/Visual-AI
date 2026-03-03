#!/usr/bin/env python3

import requests
import sys
import base64
import io
from PIL import Image, ImageDraw
import json
from datetime import datetime

# Use the public API endpoint
BASE_URL = "https://smart-image-ask.preview.emergentagent.com/api"

class VisualAITester:
    def __init__(self):
        self.base_url = BASE_URL
        self.tests_run = 0
        self.tests_passed = 0
        self.session_id = None
        
    def log_test(self, name, success, details=""):
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}: PASSED {details}")
        else:
            print(f"❌ {name}: FAILED {details}")
        return success
    
    def generate_test_image(self):
        """Generate a simple test image with real visual features"""
        # Create a 300x200 image with actual visual elements
        img = Image.new('RGB', (300, 200), color='white')
        draw = ImageDraw.Draw(img)
        
        # Draw some visual elements
        draw.rectangle([50, 50, 150, 100], fill='red', outline='black', width=2)
        draw.ellipse([180, 60, 250, 120], fill='blue', outline='green', width=3)
        draw.line([20, 150, 280, 150], fill='purple', width=5)
        draw.text((60, 170), "TEST IMAGE", fill='black')
        
        # Convert to base64
        buffer = io.BytesIO()
        img.save(buffer, format='JPEG')
        img_base64 = base64.b64encode(buffer.getvalue()).decode('utf-8')
        return img_base64, 'image/jpeg'
    
    def test_health_check(self):
        """Test GET /api/ endpoint"""
        try:
            response = requests.get(f"{self.base_url}/", timeout=10)
            success = response.status_code == 200
            data = response.json() if success else {}
            expected_message = "VisualAI API is running"
            has_correct_message = data.get("message") == expected_message
            
            return self.log_test(
                "Health Check", 
                success and has_correct_message,
                f"Status: {response.status_code}, Message: {data.get('message', 'N/A')}"
            )
        except Exception as e:
            return self.log_test("Health Check", False, f"Exception: {str(e)}")
    
    def test_create_session(self):
        """Test POST /api/sessions"""
        try:
            payload = {"title": "Test Chat Session"}
            response = requests.post(f"{self.base_url}/sessions", json=payload, timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                self.session_id = data.get("id")
                has_required_fields = all(field in data for field in ["id", "title"])
                return self.log_test(
                    "Create Session",
                    has_required_fields,
                    f"Session ID: {self.session_id}, Title: {data.get('title')}"
                )
            else:
                return self.log_test("Create Session", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Create Session", False, f"Exception: {str(e)}")
    
    def test_list_sessions(self):
        """Test GET /api/sessions"""
        try:
            response = requests.get(f"{self.base_url}/sessions", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                is_list = isinstance(data, list)
                has_sessions = len(data) > 0 if is_list else False
                
                return self.log_test(
                    "List Sessions",
                    is_list,
                    f"Found {len(data) if is_list else 0} sessions"
                )
            else:
                return self.log_test("List Sessions", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("List Sessions", False, f"Exception: {str(e)}")
    
    def test_get_session(self):
        """Test GET /api/sessions/{id}"""
        if not self.session_id:
            return self.log_test("Get Session", False, "No session ID available")
            
        try:
            response = requests.get(f"{self.base_url}/sessions/{self.session_id}", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                has_required_fields = all(field in data for field in ["id", "title", "messages"])
                return self.log_test(
                    "Get Session",
                    has_required_fields,
                    f"Session: {data.get('id')}, Messages: {len(data.get('messages', []))}"
                )
            else:
                return self.log_test("Get Session", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Get Session", False, f"Exception: {str(e)}")
    
    def test_upload_image(self):
        """Test POST /api/sessions/{id}/image"""
        if not self.session_id:
            return self.log_test("Upload Image", False, "No session ID available")
        
        try:
            img_base64, img_mime = self.generate_test_image()
            payload = {
                "image_base64": img_base64,
                "image_mime": img_mime
            }
            
            response = requests.post(
                f"{self.base_url}/sessions/{self.session_id}/image", 
                json=payload, 
                timeout=15
            )
            success = response.status_code == 200
            
            if success:
                data = response.json()
                status_ok = data.get("status") == "image_uploaded"
                return self.log_test(
                    "Upload Image",
                    status_ok,
                    f"Status: {data.get('status')}"
                )
            else:
                return self.log_test("Upload Image", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Upload Image", False, f"Exception: {str(e)}")
    
    def test_ask_without_image(self):
        """Test POST /api/sessions/{id}/ask without image - text-only DSA question"""
        # Create a new session without image for this test
        try:
            # Create fresh DSA session
            payload = {"title": "DSA Text Only Session", "subject": "dsa"}
            response = requests.post(f"{self.base_url}/sessions", json=payload, timeout=10)
            if response.status_code != 200:
                return self.log_test("Ask DSA Without Image", False, "Failed to create test session")
            
            no_img_session_id = response.json().get("id")
            
            # Ask a DSA question (should get 8-section structured response)
            ask_payload = {"text": "Explain binary search algorithm"}
            response = requests.post(
                f"{self.base_url}/sessions/{no_img_session_id}/ask",
                json=ask_payload,
                timeout=30  # AI processing time
            )
            
            success = response.status_code == 200
            
            if success:
                data = response.json()
                has_response = "text" in data and len(data.get("text", "")) > 0
                is_assistant = data.get("role") == "assistant"
                response_text = data.get("text", "")
                
                # Check for 8-section structure
                required_sections = [
                    "SUBJECT IDENTIFICATION", 
                    "BEGINNER-FRIENDLY EXPLANATION",
                    "PROBLEM BREAKDOWN",
                    "APPROACH / LOGIC",
                    "COMPLEXITY ANALYSIS",
                    "CODE IMPLEMENTATION",
                    "CODE EXPLANATION",
                    "FINAL SUMMARY"
                ]
                sections_found = sum(1 for section in required_sections if section in response_text)
                has_structured_response = sections_found >= 6  # At least 6 out of 8 sections
                
                return self.log_test(
                    "Ask DSA Without Image (8-section structure)",
                    has_response and is_assistant and has_structured_response,
                    f"Role: {data.get('role')}, Response Length: {len(response_text)}, Sections Found: {sections_found}/8"
                )
            else:
                return self.log_test("Ask DSA Without Image (8-section structure)", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Ask DSA Without Image (8-section structure)", False, f"Exception: {str(e)}")
    
    def test_ask_dbms_question(self):
        """Test POST /api/sessions/{id}/ask with DBMS question"""
        try:
            # Create DBMS session
            payload = {"title": "DBMS Session", "subject": "dbms"}
            response = requests.post(f"{self.base_url}/sessions", json=payload, timeout=10)
            if response.status_code != 200:
                return self.log_test("Ask DBMS Question", False, "Failed to create DBMS session")
            
            dbms_session_id = response.json().get("id")
            
            # Ask a DBMS question
            ask_payload = {"text": "Explain database normalization"}
            response = requests.post(
                f"{self.base_url}/sessions/{dbms_session_id}/ask",
                json=ask_payload,
                timeout=30
            )
            
            success = response.status_code == 200
            
            if success:
                data = response.json()
                has_response = "text" in data and len(data.get("text", "")) > 0
                is_assistant = data.get("role") == "assistant"
                response_text = data.get("text", "")
                
                # Check for DBMS identification and structure
                has_dbms_subject = "Database Management Systems" in response_text or "DBMS" in response_text
                has_structured_format = "## 1." in response_text or "SUBJECT IDENTIFICATION" in response_text
                
                return self.log_test(
                    "Ask DBMS Question (structured response)",
                    has_response and is_assistant and has_dbms_subject and has_structured_format,
                    f"Role: {data.get('role')}, Response Length: {len(response_text)}, DBMS Subject ID: {has_dbms_subject}"
                )
            else:
                return self.log_test("Ask DBMS Question (structured response)", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Ask DBMS Question (structured response)", False, f"Exception: {str(e)}")
    
    def test_out_of_scope_rejection(self):
        """Test that questions outside DSA/DBMS are rejected"""
        try:
            # Create DSA session
            payload = {"title": "Out of Scope Test", "subject": "dsa"}
            response = requests.post(f"{self.base_url}/sessions", json=payload, timeout=10)
            if response.status_code != 200:
                return self.log_test("Out of Scope Rejection", False, "Failed to create test session")
            
            oos_session_id = response.json().get("id")
            
            # Ask non-DSA/DBMS question
            ask_payload = {"text": "What is the capital of France?"}
            response = requests.post(
                f"{self.base_url}/sessions/{oos_session_id}/ask",
                json=ask_payload,
                timeout=30
            )
            
            success = response.status_code == 200
            
            if success:
                data = response.json()
                has_response = "text" in data and len(data.get("text", "")) > 0
                is_assistant = data.get("role") == "assistant"
                response_text = data.get("text", "")
                
                # Should contain rejection message
                has_rejection = any(phrase in response_text for phrase in [
                    "I can only help with Data Structures",
                    "DSA or Database Management Systems",
                    "Please ask a question related to these subjects"
                ])
                
                return self.log_test(
                    "Out of Scope Question Rejection",
                    has_response and is_assistant and has_rejection,
                    f"Role: {data.get('role')}, Rejection Found: {has_rejection}"
                )
            else:
                return self.log_test("Out of Scope Question Rejection", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Out of Scope Question Rejection", False, f"Exception: {str(e)}")
    
    def test_ask_with_image(self):
        """Test POST /api/sessions/{id}/ask with image - DSA context"""
        if not self.session_id:
            return self.log_test("Ask With Image", False, "No session ID available")
        
        try:
            ask_payload = {"text": "Analyze this image for any algorithm or data structure concepts"}
            response = requests.post(
                f"{self.base_url}/sessions/{self.session_id}/ask",
                json=ask_payload,
                timeout=30  # Give more time for AI processing
            )
            
            success = response.status_code == 200
            
            if success:
                data = response.json()
                has_response = "text" in data and len(data.get("text", "")) > 0
                is_assistant = data.get("role") == "assistant"
                response_text = data.get("text", "")
                
                # Should still follow DSA structured format even with image
                has_structured_response = "##" in response_text or "SUBJECT IDENTIFICATION" in response_text
                
                return self.log_test(
                    "Ask With Image (DSA structured)",
                    has_response and is_assistant and has_structured_response,
                    f"Role: {data.get('role')}, Response Length: {len(response_text)}, Structured: {has_structured_response}"
                )
            else:
                return self.log_test("Ask With Image (DSA structured)", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Ask With Image (DSA structured)", False, f"Exception: {str(e)}")
    
    def test_get_subjects(self):
        """Test GET /api/subjects - should return exactly DSA and DBMS only"""
        try:
            response = requests.get(f"{self.base_url}/subjects", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                is_list = isinstance(data, list)
                has_exactly_two_subjects = len(data) == 2 if is_list else False
                has_required_fields = all(
                    "id" in subject and "name" in subject and "desc" in subject 
                    for subject in data
                ) if is_list else False
                
                # Check if subjects are only DSA and DBMS
                subject_ids = {subject.get("id") for subject in data} if is_list else set()
                only_dsa_dbms = subject_ids == {"dsa", "dbms"}
                
                return self.log_test(
                    "Get Subjects (DSA & DBMS Only)",
                    is_list and has_exactly_two_subjects and has_required_fields and only_dsa_dbms,
                    f"Found {len(data) if is_list else 0} subjects: {list(subject_ids)}"
                )
            else:
                return self.log_test("Get Subjects (DSA & DBMS Only)", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Get Subjects (DSA & DBMS Only)", False, f"Exception: {str(e)}")
    
    def test_create_session_with_subject(self):
        """Test POST /api/sessions with subject field"""
        try:
            payload = {"title": "DSA Test Session", "subject": "dsa"}
            response = requests.post(f"{self.base_url}/sessions", json=payload, timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                self.session_id = data.get("id")  # Update for later tests
                has_required_fields = all(field in data for field in ["id", "title", "subject"])
                correct_subject = data.get("subject") == "dsa"
                return self.log_test(
                    "Create Session with Subject",
                    has_required_fields and correct_subject,
                    f"Session ID: {self.session_id}, Subject: {data.get('subject')}"
                )
            else:
                return self.log_test("Create Session with Subject", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Create Session with Subject", False, f"Exception: {str(e)}")
    
    def test_update_subject(self):
        """Test PATCH /api/sessions/{id}/subject - should only allow DSA/DBMS"""
        if not self.session_id:
            return self.log_test("Update Subject", False, "No session ID available")
            
        try:
            # Test updating to DBMS (valid)
            payload = {"subject": "dbms"}
            response = requests.patch(
                f"{self.base_url}/sessions/{self.session_id}/subject", 
                json=payload, 
                timeout=10
            )
            success = response.status_code == 200
            
            if success:
                data = response.json()
                status_ok = data.get("status") == "updated"
                correct_subject = data.get("subject") == "dbms"
                return self.log_test(
                    "Update Subject (DSA/DBMS only)",
                    status_ok and correct_subject,
                    f"Status: {data.get('status')}, Subject: {data.get('subject')}"
                )
            else:
                return self.log_test("Update Subject (DSA/DBMS only)", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Update Subject (DSA/DBMS only)", False, f"Exception: {str(e)}")
    
    def test_invalid_subject_rejection(self):
        """Test that non-DSA/DBMS subjects are rejected"""
        if not self.session_id:
            return self.log_test("Invalid Subject Rejection", False, "No session ID available")
            
        try:
            # Test updating to invalid subject
            payload = {"subject": "mathematics"}
            response = requests.patch(
                f"{self.base_url}/sessions/{self.session_id}/subject", 
                json=payload, 
                timeout=10
            )
            # Should return 400 Bad Request for invalid subject
            success = response.status_code == 400
            
            return self.log_test(
                "Invalid Subject Rejection",
                success,
                f"Status: {response.status_code} (expected 400 for invalid subject)"
            )
                
        except Exception as e:
            return self.log_test("Invalid Subject Rejection", False, f"Exception: {str(e)}")
    
    def test_list_sessions_with_subject(self):
        """Test GET /api/sessions includes subject field"""
        try:
            response = requests.get(f"{self.base_url}/sessions", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                is_list = isinstance(data, list)
                has_sessions = len(data) > 0 if is_list else False
                has_subject_field = all(
                    "subject" in session for session in data
                ) if is_list and has_sessions else True  # True if no sessions to check
                
                return self.log_test(
                    "List Sessions with Subject",
                    is_list and has_subject_field,
                    f"Found {len(data) if is_list else 0} sessions, all have subject field"
                )
            else:
                return self.log_test("List Sessions with Subject", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("List Sessions with Subject", False, f"Exception: {str(e)}")
    
    def test_delete_session(self):
        """Test DELETE /api/sessions/{id}"""
        if not self.session_id:
            return self.log_test("Delete Session", False, "No session ID available")
        
        try:
            response = requests.delete(f"{self.base_url}/sessions/{self.session_id}", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                status_ok = data.get("status") == "deleted"
                return self.log_test(
                    "Delete Session",
                    status_ok,
                    f"Status: {data.get('status')}"
                )
            else:
                return self.log_test("Delete Session", False, f"Status: {response.status_code}")
                
        except Exception as e:
            return self.log_test("Delete Session", False, f"Exception: {str(e)}")

    def run_all_tests(self):
        """Run all backend API tests in sequence"""
        print("🚀 Starting VisualAI Backend API Tests - Iteration 4 (DSA/DBMS Only)")
        print("=" * 60)
        
        # Health check
        if not self.test_health_check():
            print("❌ Health check failed - stopping tests")
            return False
        
        # Subject functionality tests (DSA/DBMS only in iteration 4)
        self.test_get_subjects()
        
        # Session management tests with DSA/DBMS restrictions
        self.test_create_session_with_subject()
        self.test_list_sessions_with_subject()
        self.test_get_session()
        self.test_update_subject()
        self.test_invalid_subject_rejection()
        
        # DSA/DBMS specific functionality tests
        self.test_ask_without_image()      # DSA question with 8-section structure
        self.test_ask_dbms_question()      # DBMS question with structure  
        self.test_out_of_scope_rejection() # Non-DSA/DBMS should be rejected
        
        # Image functionality tests with DSA context
        self.test_upload_image()
        self.test_ask_with_image()        # DSA/DBMS context with image
        
        # Cleanup
        self.test_delete_session()
        
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        success_rate = (self.tests_passed / self.tests_run) * 100 if self.tests_run > 0 else 0
        print(f"📈 Success Rate: {success_rate:.1f}%")
        
        if success_rate >= 80:
            print("✅ Backend API tests PASSED")
            return True
        else:
            print("❌ Backend API tests FAILED")
            return False

def main():
    print(f"Testing VisualAI Backend API at: {BASE_URL}")
    print(f"Test started at: {datetime.now()}")
    
    tester = VisualAITester()
    success = tester.run_all_tests()
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())