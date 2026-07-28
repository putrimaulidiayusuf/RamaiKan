# Product Requirement Document (PRD)

## Project Information

**Project Name:** EventSphere

**Tagline:**
Enterprise White-Label Event Ticketing Platform

**Version:**
1.0.0

**Status:**
Planning

---

# 1. Overview

EventSphere adalah platform Software as a Service (SaaS) berbasis multi-tenant yang memungkinkan organizer membuat, mengelola, dan menjual tiket event secara online dengan identitas brand mereka sendiri (white-label).

Platform ini juga menyediakan sistem validasi tiket berkecepatan tinggi, pengelolaan akses gerbang secara offline-first, dashboard organizer, serta ekosistem pembayaran cashless di area venue.

---

# 2. Problem Statement

Banyak penyelenggara event masih menghadapi berbagai permasalahan operasional, antara lain:

- Lonjakan trafik saat penjualan tiket menyebabkan server lambat atau gagal.
- Risiko overselling akibat pembelian kursi secara bersamaan.
- Tiket dipalsukan atau dijual kembali oleh calo.
- Validasi tiket menjadi lambat ketika koneksi internet tidak stabil.
- Pembayaran makanan dan merchandise masih menggunakan uang tunai.

---

# 3. Solution

EventSphere menyediakan solusi berupa:

- White-label SaaS Platform
- Online Ticket Booking
- Interactive Seat Selection
- Redis Seat Locking
- Dynamic QR Ticket
- Offline Gate Validation
- Organizer Dashboard
- Cashless Wallet
- Vendor Payment
- Analytics Dashboard

---

# 4. Target Users

## Visitor

Pengunjung yang membeli tiket dan menghadiri event.

---

## Organizer

Penyelenggara event yang mengelola seluruh aktivitas penjualan tiket.

---

## Gate Staff

Petugas yang melakukan validasi tiket di pintu masuk.

---

## Vendor

Tenant makanan, minuman, maupun merchandise yang menerima pembayaran cashless.

---

# 5. Goals

- Mempermudah penjualan tiket online.
- Mengurangi risiko overselling.
- Mempercepat proses masuk ke venue.
- Mendukung transaksi cashless.
- Menyediakan platform white-label yang mudah digunakan.

---

# 6. MVP Features

### Authentication

- Login
- Register
- Forgot Password

### Event

- Event List
- Event Detail
- Event Search

### Ticket

- Seat Selection
- Checkout
- QR Ticket

### Organizer

- Dashboard
- Create Event
- Order Management

### Payment

- Payment Simulation
- Payment Callback Simulation

### Gate

- QR Validation
- Offline Cache Simulation

---

# 7. Future Features

- NFC Wristband
- AI Fraud Detection
- Dynamic QR Rotation
- Push Notification
- Email Notification
- Multi Language
- Multi Currency
- Subscription Plan
- Custom Domain

---

# 8. Success Metrics

- API Response < 200 ms
- Gate Scan < 500 ms
- Availability 99.9%
- Concurrent Users 100.000+
- Checkout 20.000+/menit

---

# 9. Technology Stack

Frontend

- Next.js
- TypeScript
- Tailwind CSS
- shadcn/ui

Backend

- Go
- Gin

Database

- MySQL

Cache

- Redis

Queue

- RabbitMQ

Storage

- MinIO

Deployment

- Docker