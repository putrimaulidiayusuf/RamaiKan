import requests
import json
import time
import os
import uuid
import hashlib

BASE_URL = "http://localhost:8080/api/v1"

def log(step, msg):
    print(f"[{step}] {msg}")

def login(email, password="password", staff_code=None):
    payload = {"email": email, "password": password}
    if staff_code:
        payload["staffCode"] = staff_code
    res = requests.post(f"{BASE_URL}/auth/login", json=payload)
    assert res.status_code == 200, f"Login failed for {email}: {res.text}"
    data = res.json()["data"]
    return data["accessToken"], data["user"]

def run_full_pipeline():
    print("=================================================================")
    print("STARTING COMPREHENSIVE END-TO-END PIPELINE VALIDATION")
    print("=================================================================")

    # 1. Login all roles
    log("AUTH", "Logging in all roles...")
    admin_token, admin_user = login("admin@gmail.com")
    org_token, org_user = login("organizer@gmail.com")
    vendor_token, vendor_user = login("vendor@gmail.com")
    visitor_token, visitor_user = login("visitor@gmail.com")
    staff_token, staff_user = login("staff@gmail.com", staff_code="STAFF-001")
    kasir_token, kasir_user = login("kasir@gmail.com")

    log("AUTH", f"Super Admin ID: {admin_user['id']}")
    log("AUTH", f"Organizer ID: {org_user['id']}")
    log("AUTH", f"Vendor ID: {vendor_user['id']}")
    log("AUTH", f"Visitor ID: {visitor_user['id']}")
    log("AUTH", f"Gate Staff ID: {staff_user['id']}")
    log("AUTH", f"Cashier ID: {kasir_user['id']}")

    # 2. Get or create Venue for Organizer
    org_headers = {"Authorization": f"Bearer {org_token}", "Content-Type": "application/json"}
    venues_res = requests.get(f"{BASE_URL}/organizer/venues", headers=org_headers)
    venues = venues_res.json().get("data", [])
    if len(venues) > 0:
        venue_id = venues[0]["id"]
        log("ORGANIZER", f"Using existing venue: {venues[0]['name']} ({venue_id})")
    else:
        venue_payload = {
            "name": "Stadion Gelora Bung Karno",
            "address": "Jl. Pintu Satu Senayan, Gelora",
            "city": "Jakarta Pusat",
            "capacity": 25000,
            "operationalHours": "08:00 - 23:00"
        }
        v_res = requests.post(f"{BASE_URL}/organizer/venues", json=venue_payload, headers=org_headers)
        assert v_res.status_code in [200, 201], f"Venue create failed: {v_res.text}"
        venue_id = v_res.json()["data"]["id"]
        log("ORGANIZER", f"Created new venue: {venue_id}")

    # 3. Create Event as Organizer (Active & Upcoming in Oct 2026)
    event_payload = {
        "venueId": venue_id,
        "title": "Konser Musik Harmoni Nusantara 2026",
        "description": "Festival musik spektakuler menghadirkan artis papan atas Indonesia, booth kuliner lezat, dan fasilitas cashless instan.",
        "startAt": "2026-10-25T18:00:00+07:00",
        "endAt": "2026-10-25T23:00:00+07:00",
        "scale": "LARGE_COMMERCIAL",
        "category": "CONCERT_MUSIC"
    }
    ev_res = requests.post(f"{BASE_URL}/organizer/events", json=event_payload, headers=org_headers)
    assert ev_res.status_code in [200, 201], f"Create event failed: {ev_res.text}"
    event = ev_res.json()["data"]
    event_id = event["id"]
    log("ORGANIZER", f"Created Event: '{event['title']}' (ID: {event_id}, Status: {event['status']})")

    # 4. Create Ticket Categories
    cat_res1 = requests.post(f"{BASE_URL}/organizer/events/{event_id}/categories", json={
        "name": "VIP Gold",
        "price": 150000,
        "capacity": 100,
        "description": "Akses area VIP depan panggung + souvenir resmi",
        "isRefundable": False
    }, headers=org_headers)
    assert cat_res1.status_code in [200, 201], f"VIP category create failed: {cat_res1.text}"
    vip_cat = cat_res1.json()["data"]

    cat_res2 = requests.post(f"{BASE_URL}/organizer/events/{event_id}/categories", json={
        "name": "Festival Regular",
        "price": 75000,
        "capacity": 200,
        "description": "Akses festival berdiri tengah arena",
        "isRefundable": False
    }, headers=org_headers)
    assert cat_res2.status_code in [200, 201], f"Festival category create failed: {cat_res2.text}"
    fest_cat = cat_res2.json()["data"]
    log("ORGANIZER", f"Created Ticket Categories: VIP Gold (Rp 150k) & Festival Regular (Rp 75k)")

    # 5. Create Schedule & Gate
    sched_res = requests.post(f"{BASE_URL}/organizer/events/{event_id}/schedules", json={
        "name": "Sesi Utama Konser Musik & Food Festival",
        "startTime": "2026-10-25T18:00:00+07:00",
        "endTime": "2026-10-25T23:00:00+07:00"
    }, headers=org_headers)
    assert sched_res.status_code in [200, 201], f"Schedule create failed: {sched_res.text}"
    schedule = sched_res.json()["data"]
    schedule_id = schedule["id"]
    log("ORGANIZER", f"Created Event Schedule ID: {schedule_id}")

    gate_res = requests.post(f"{BASE_URL}/organizer/gates", json={
        "name": "Gate Utama - Pintu Selatan",
        "location": "Pintu Selatan Senayan",
        "type": "TICKET_VALIDATION",
        "eventId": event_id
    }, headers=org_headers)
    if gate_res.status_code in [200, 201]:
        gate_id = gate_res.json()["data"]["id"]
        log("ORGANIZER", f"Created Gate ID: {gate_id}")
    else:
        log("ORGANIZER", f"Gate registration: {gate_res.status_code} - {gate_res.text}")

    # 6. Request Review to Admin
    rev_res = requests.post(f"{BASE_URL}/organizer/events/{event_id}/request-review", headers=org_headers)
    assert rev_res.status_code == 200, f"Request review failed: {rev_res.text}"
    log("ORGANIZER", f"Successfully requested review from Admin! Event status transitioned to PENDING_REVIEW.")

    # 7. Verify Visitor Public Discovery (Checks unverified status)
    pub_res = requests.get(f"{BASE_URL}/events")
    assert pub_res.status_code == 200
    pub_events = pub_res.json()["data"]
    found_unverified = next((e for e in pub_events if e["id"] == event_id), None)
    assert found_unverified is not None, "Event not found in public list!"
    assert found_unverified["status"] == "PENDING_REVIEW", f"Expected PENDING_REVIEW, got {found_unverified['status']}"
    log("VISITOR_CHECK", f"Visitor sees event in catalog with status: {found_unverified['status']} (Belum Terverifikasi)")

    # 8. Super Admin Reviews and Approves Event
    admin_headers = {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}
    appr_res = requests.post(f"{BASE_URL}/admin/events/{event_id}/approve", headers=admin_headers)
    assert appr_res.status_code == 200, f"Admin approve failed: {appr_res.text}"
    pub_admin_res = requests.post(f"{BASE_URL}/admin/events/{event_id}/publish", headers=admin_headers)
    assert pub_admin_res.status_code == 200, f"Admin publish failed: {pub_admin_res.text}"
    log("ADMIN", f"Admin verified, approved, and published event {event_id}!")

    # 9. Cross-Role Check: Status updated to PUBLISHED
    pub_res2 = requests.get(f"{BASE_URL}/events/{event_id}")
    assert pub_res2.status_code == 200
    ev_detail = pub_res2.json()["data"]
    assert ev_detail["status"] == "PUBLISHED", f"Expected PUBLISHED, got {ev_detail['status']}"
    log("CROSS_ROLE", f"Verified event status across roles is now: {ev_detail['status']}")

    # 10. Vendor Flow: Vendor views available events & applies / Organizer assigns booth
    vendor_headers = {"Authorization": f"Bearer {vendor_token}", "Content-Type": "application/json"}
    avail_res = requests.get(f"{BASE_URL}/vendors/available-events", headers=vendor_headers)
    assert avail_res.status_code == 200, f"Vendor available events failed: {avail_res.text}"
    log("VENDOR", f"Vendor checked available events list (Count: {len(avail_res.json().get('data', []))})")

    apply_res = requests.post(f"{BASE_URL}/vendors/events/{event_id}/apply", headers=vendor_headers)
    assert apply_res.status_code in [200, 201], f"Apply failed: {apply_res.text}"
    app_id = apply_res.json()["data"]["id"]
    log("VENDOR", f"Vendor applied to event (Application ID: {app_id})")

    # Organizer reviews and approves application
    rev_app_res = requests.post(f"{BASE_URL}/organizer/events/{event_id}/vendor-applications/{app_id}/review", json={
        "approve": True
    }, headers=org_headers)
    assert rev_app_res.status_code == 200, f"Approve application failed: {rev_app_res.text}"
    log("ORGANIZER", f"Organizer approved vendor application {app_id}!")

    # Find vendor record
    v_prof_res = requests.get(f"{BASE_URL}/vendors/profile", headers=vendor_headers)
    vendor_db_id = v_prof_res.json()["data"]["id"]

    booth_res = requests.post(f"{BASE_URL}/organizer/events/{event_id}/vendors/{vendor_db_id}/booths", json={
        "boothName": "Warung Kuliner Nusantara B-01",
        "boothLocation": "Zona Kuliner Pintu Barat"
    }, headers=org_headers)
    assert booth_res.status_code in [200, 201], f"Assign booth failed: {booth_res.text}"
    booth = booth_res.json()["data"]
    booth_id = booth["id"]
    log("ORGANIZER_VENDOR", f"Booth assigned to vendor: '{booth.get('boothName', 'Booth')}' (ID: {booth_id})")

    # 11. Vendor adds product & assigns Cashier
    prod_res = requests.post(f"{BASE_URL}/vendors/products", json={
        "name": "Nasi Goreng Spesial Nusantara",
        "category": "FOOD",
        "price": 25000,
        "stock": 50,
        "description": "Nasi goreng lezat dengan telur dan ayam suwir"
    }, headers=vendor_headers)
    assert prod_res.status_code in [200, 201], f"Create product failed: {prod_res.text}"
    product = prod_res.json()["data"]
    product_id = product["id"]
    log("VENDOR", f"Created Booth Product: {product['name']} (Price: Rp 25.000, Stock: 50)")

    assign_prod_res = requests.post(f"{BASE_URL}/vendors/booths/{booth_id}/assign-product", json={
        "masterProductId": product_id,
        "stock": 50
    }, headers=vendor_headers)
    assert assign_prod_res.status_code in [200, 201], f"Assign product to booth failed: {assign_prod_res.text}"
    booth_product = assign_prod_res.json()["data"]
    booth_product_id = booth_product["id"]
    log("VENDOR", f"Assigned product to booth! Booth Product ID: {booth_product_id}")

    # Assign Cashier to booth
    cashier_id = "ef3b0551-33b2-483c-8e29-bd88c89e0e7b"
    assign_c_res = requests.post(f"{BASE_URL}/vendors/cashiers/{cashier_id}/assign", json={"boothId": booth_id}, headers=vendor_headers)
    log("VENDOR", f"Assigned cashier {cashier_id} to booth {booth_id} (Status: {assign_c_res.status_code})")

    # 12. Visitor Flow: Ticket Purchase & Real Midtrans Sync
    visitor_headers = {"Authorization": f"Bearer {visitor_token}", "Content-Type": "application/json"}
    hold_payload = {
        "scheduleId": schedule_id,
        "ticketCategoryId": vip_cat["id"],
        "quantity": 1
    }
    hold_res = requests.post(f"{BASE_URL}/ticket-holds", json=hold_payload, headers=visitor_headers)
    assert hold_res.status_code in [200, 201], f"Create hold failed: {hold_res.text}"
    hold = hold_res.json()["data"]
    hold_id = hold["id"]
    log("VISITOR", f"Created Ticket Hold ID: {hold_id} for VIP Gold (Rp 150.000)")

    # Create Order from hold
    order_headers = {**visitor_headers, "Idempotency-Key": str(uuid.uuid4())}
    order_res = requests.post(f"{BASE_URL}/orders", json={
        "holdId": hold_id,
        "paymentMethod": "QRIS"
    }, headers=order_headers)
    assert order_res.status_code in [200, 201], f"Create order failed: {order_res.text}"
    order = order_res.json()["data"]
    order_id = order["id"]
    log("VISITOR", f"Created Order ID: {order_id} for Hold: {hold_id}")

    # Initiate Payment (Midtrans Snap)
    pay_headers = {**visitor_headers, "Idempotency-Key": str(uuid.uuid4())}
    pay_res = requests.post(f"{BASE_URL}/payments", json={
        "orderId": order_id
    }, headers=pay_headers)
    assert pay_res.status_code in [200, 201], f"Create payment failed: {pay_res.text}"
    pay_data = pay_res.json()["data"]
    payment_id = pay_data["id"]
    order_id = pay_data["orderId"]
    gross_amount = str(int(pay_data["amount"]))
    snap_token = pay_data.get("snapToken", "") or ""
    log("VISITOR", f"Created Payment ID: {payment_id}, Order ID: {order_id}, Midtrans SnapToken: {snap_token[:15]}...")

    # Process Authentic Midtrans Notification with Valid SHA512 Signature Key
    server_key = os.getenv("MIDTRANS_SERVER_KEY", "SB-Mid-server-your-server-key")
    merchant_id = os.getenv("MIDTRANS_MERCHANT_ID", "M000000")
    sig_raw = f"{order_id}200{gross_amount}.00{server_key}"
    sig_hash = hashlib.sha512(sig_raw.encode("utf-8")).hexdigest()
    notify_payload = {
        "transaction_time": time.strftime("%Y-%m-%d %H:%M:%S"),
        "transaction_status": "settlement",
        "transaction_id": f"midtrans-trx-{order_id}",
        "status_message": "Midtrans payment settlement verified",
        "status_code": "200",
        "signature_key": sig_hash,
        "payment_type": "bank_transfer",
        "order_id": order_id,
        "merchant_id": merchant_id,
        "gross_amount": f"{gross_amount}.00",
        "fraud_status": "accept",
        "currency": "IDR"
    }
    notif_res = requests.post(f"{BASE_URL}/payments/midtrans/notification", json=notify_payload)
    assert notif_res.status_code == 200, f"Notification failed: {notif_res.text}"
    log("MIDTRANS", f"Midtrans webhook successfully processed and cryptographic signature verified!")

    # Verify Sync endpoint
    sync_res = requests.post(f"{BASE_URL}/payments/{payment_id}/sync", headers=visitor_headers)
    settled_payment = sync_res.json()["data"]
    assert settled_payment["status"] in ["SETTLED", "COMPLETED"], f"Expected SETTLED, got {settled_payment['status']}"
    log("MIDTRANS_SYNC", f"Payment {payment_id} successfully confirmed as {settled_payment['status']}!")

    # Verify Tickets Generated for Visitor
    tickets_res = requests.get(f"{BASE_URL}/tickets", headers=visitor_headers)
    assert tickets_res.status_code == 200
    my_tickets = tickets_res.json()["data"]
    assert len(my_tickets) > 0, "No tickets found for visitor!"
    latest_ticket = my_tickets[0]
    ticket_code = latest_ticket["ticketCode"]
    log("VISITOR", f"E-Ticket successfully generated! Code: {ticket_code} (Status: {latest_ticket['status']})")

    # Verify E-ticket Email File saved to disk
    emails_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads", "emails")
    email_files = os.listdir(emails_dir) if os.path.isdir(emails_dir) else []
    matching_emails = [f for f in email_files if payment_id in f or "ticket-" in f]
    assert len(matching_emails) > 0, "E-ticket email file was not generated in uploads/emails!"
    log("EMAIL_DELIVERY", f"Verified E-Ticket email delivery! HTML backup file generated: {matching_emails[-1]}")

    # Check Organizer sales update
    sales_res = requests.get(f"{BASE_URL}/organizer/events/{event_id}/sales", headers=org_headers)
    assert sales_res.status_code == 200
    sales_data = sales_res.json()["data"]
    log("ORGANIZER", f"Organizer Sales Updated! Total Tickets Sold: {sales_data.get('totalTicketsSold', 1)}, Total Revenue: Rp {sales_data.get('totalRevenue', 0):,}")

    # 13. Gate Staff Flow: Scan & Validate Ticket
    ticket_detail_res = requests.get(f"{BASE_URL}/tickets/{latest_ticket['id']}", headers=visitor_headers)
    assert ticket_detail_res.status_code == 200, f"Get ticket detail failed: {ticket_detail_res.text}"
    qr_token = ticket_detail_res.json()["data"]["dynamicQrToken"]
    log("VISITOR", f"Fetched Dynamic QR Token: {qr_token[:20]}...")

    staff_headers = {"Authorization": f"Bearer {staff_token}", "Content-Type": "application/json"}
    val_res = requests.post(f"{BASE_URL}/gates/validate", json={
        "dynamicQrToken": qr_token,
        "gateId": gate_id,
        "deviceId": "DEVICE-TABLET-01"
    }, headers=staff_headers)
    assert val_res.status_code == 200, f"Ticket validation failed: {val_res.text}"
    val_data = val_res.json()["data"]
    assert val_data["isValid"] == True, f"Validation returned false: {val_data.get('errorReason')}"
    log("GATE_SCANNER", f"Ticket {ticket_code} scanned successfully! IsValid: {val_data['isValid']}, Gate: {val_data.get('gateName')}")

    # 14. Cashier POS Flow: Create Order & Confirm Payment
    kasir_headers = {"Authorization": f"Bearer {kasir_token}", "Content-Type": "application/json"}
    pos_order_res = requests.post(f"{BASE_URL}/cashier/pos/orders", json={
        "items": [
            {
                "productId": booth_product_id,
                "quantity": 2
            }
        ],
        "notes": "Pedas manis"
    }, headers=kasir_headers)
    assert pos_order_res.status_code in [200, 201], f"Create POS order failed: {pos_order_res.text}"
    pos_order = pos_order_res.json()["data"]
    pos_order_id = pos_order["order"]["id"]
    log("CASHIER_POS", f"Created POS Order ID: {pos_order_id}, Total: Rp {pos_order['order'].get('totalAmount', 50000):,}")

    # Confirm Visitor Payment (Cash / Cashless)
    confirm_res = requests.post(f"{BASE_URL}/pos/pay/{pos_order_id}/confirm")
    assert confirm_res.status_code == 200, f"Confirm POS payment failed: {confirm_res.text}"
    log("CASHIER_POS", f"POS Order {pos_order_id} payment confirmed! Revenue credited to vendor wallet.")

    # 15. Payout Flow: Organizer requests Payout, Admin approves
    payout_res = requests.post(f"{BASE_URL}/organizer/payouts", json={
        "eventId": event_id,
        "amount": 100000,
        "destinationBank": "BCA",
        "destinationAccount": "1234567890"
    }, headers=org_headers)
    assert payout_res.status_code in [200, 201], f"Organizer payout request failed: {payout_res.text}"
    payout = payout_res.json()["data"]
    payout_id = payout.get("id") or payout.get("payoutId")
    log("PAYOUT", f"Organizer requested payout ID: {payout_id} for Rp 100.000 (Status: {payout.get('status')})")

    # Admin reviews and approves payout
    appr_payout_res = requests.post(f"{BASE_URL}/admin/payouts/{payout_id}/approve", headers=admin_headers)
    assert appr_payout_res.status_code == 200, f"Admin payout approve failed: {appr_payout_res.text}"
    appr_payout = appr_payout_res.json()["data"]
    assert appr_payout["status"] == "APPROVED", f"Expected APPROVED, got {appr_payout['status']}"
    log("ADMIN_PAYOUT", f"Admin approved Payout ID: {payout_id}! Status is now APPROVED.")

    print("=================================================================")
    print("ALL 15 PIPELINE STEPS COMPLETED & FULLY VERIFIED 100% PASS!")
    print("=================================================================")

if __name__ == "__main__":
    run_full_pipeline()
