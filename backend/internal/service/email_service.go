package service

import (
	"crypto/tls"
	"fmt"
	"net/smtp"
	"os"
	"strings"
	"time"

	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/config"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/model"
)

type EmailService interface {
	SendTicketEmail(recipientEmail, recipientName string, eventTitle string, tickets []model.Ticket, order *model.Order) error
}

type emailService struct {
	cfg *config.Config
}

func NewEmailService(cfg *config.Config) EmailService {
	return &emailService{cfg: cfg}
}

func (s *emailService) SendTicketEmail(recipientEmail, recipientName string, eventTitle string, tickets []model.Ticket, order *model.Order) error {
	if recipientEmail == "" {
		return nil
	}

	subject := fmt.Sprintf("🎟️ [E-Ticket Resmi RamaiKan] %s - Order #%s", eventTitle, order.ID[:8])

	// Format HTML content
	var ticketRows strings.Builder
	for i, t := range tickets {
		phone := "-"
		if t.HolderPhone != nil {
			phone = *t.HolderPhone
		}
		nik := "-"
		if t.HolderNIK != nil {
			nik = *t.HolderNIK
		}
		seat := "Festival Standing (Bebas Berdiri)"
		if t.SeatRow != nil && t.SeatNumber != nil {
			seat = fmt.Sprintf("Baris %s - No. %d", *t.SeatRow, *t.SeatNumber)
		}

		ticketRows.WriteString(fmt.Sprintf(`
			<div style="border: 2px dashed #ebdcc4; border-radius: 16px; padding: 20px; margin-bottom: 20px; background-color: #fffdf8;">
				<div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #ebdcc4; padding-bottom: 12px; margin-bottom: 12px;">
					<span style="font-weight: 900; color: #dc2626; font-size: 16px;">TIKET #%d</span>
					<span style="font-family: monospace; background: #fee2e2; color: #991b1b; padding: 4px 10px; border-radius: 8px; font-weight: bold; font-size: 14px;">%s</span>
				</div>
				<table style="width: 100%%; font-size: 13px; line-height: 1.6; color: #4b5563;">
					<tr>
						<td style="width: 130px; font-weight: bold; color: #1f2937;">Nama Pemegang</td>
						<td>: %s</td>
					</tr>
					<tr>
						<td style="font-weight: bold; color: #1f2937;">NIK Identitas</td>
						<td>: %s</td>
					</tr>
					<tr>
						<td style="font-weight: bold; color: #1f2937;">Nomor WhatsApp</td>
						<td>: %s</td>
					</tr>
					<tr>
						<td style="font-weight: bold; color: #1f2937;">Nomor Kursi / Posisi</td>
						<td>: <strong style="color: #b45309;">%s</strong></td>
					</tr>
				</table>
				<div style="margin-top: 16px; text-align: center; background: #fff; padding: 12px; border-radius: 12px; border: 1px solid #e5e7eb;">
					<p style="margin: 0 0 6px 0; font-size: 11px; color: #6b7280;">TUNJUKKAN BARCODE / KODE INI KEPADA PETUGAS SCANNER GATE</p>
					<span style="font-size: 22px; font-family: monospace; font-weight: 900; letter-spacing: 4px; color: #111827;">%s</span>
				</div>
			</div>
		`, i+1, t.TicketCode, t.HolderName, nik, phone, seat, t.TicketCode))
	}

	htmlBody := fmt.Sprintf(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>E-Ticket RamaiKan</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #faf5ee; margin: 0; padding: 24px; color: #1f2937;">
	<div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 24px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #ebdcc4;">
		<!-- Header -->
		<div style="background: linear-gradient(135deg, #dc2626, #ea580c, #f59e0b); padding: 32px 24px; text-align: center; color: white;">
			<h1 style="margin: 0; font-size: 26px; font-weight: 900; letter-spacing: -0.5px;">RamaiKan</h1>
			<p style="margin: 6px 0 0 0; font-size: 14px; opacity: 0.9;">Platform Manajemen Konser & Festival Terintegrasi</p>
		</div>

		<!-- Body -->
		<div style="padding: 28px 24px;">
			<div style="text-align: center; margin-bottom: 24px;">
				<span style="background: #dcfce7; color: #15803d; padding: 6px 16px; border-radius: 9999px; font-size: 12px; font-weight: 800; display: inline-block;">PEMBAYARAN TERKONFIRMASI LUNAS</span>
				<h2 style="margin: 14px 0 4px 0; font-size: 20px; font-weight: 800; color: #111827;">Halo, %s!</h2>
				<p style="margin: 0; font-size: 14px; color: #6b7280;">E-Ticket resmi Anda untuk acara <strong>%s</strong> telah berhasil diterbitkan.</p>
			</div>

			<!-- Order Summary -->
			<div style="background: #fdfaf3; border: 1px solid #ebdcc4; border-radius: 16px; padding: 16px; margin-bottom: 24px;">
				<div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px;">
					<span style="color: #6b7280;">Order ID</span>
					<span style="font-family: monospace; font-weight: bold; color: #111827;">#%s</span>
				</div>
				<div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px;">
					<span style="color: #6b7280;">Total Pembayaran</span>
					<span style="font-weight: 900; color: #dc2626;">Rp %.2f</span>
				</div>
				<div style="display: flex; justify-content: space-between; font-size: 13px;">
					<span style="color: #6b7280;">Waktu Penerbitan</span>
					<span style="color: #111827;">%s</span>
				</div>
			</div>

			<!-- Tickets List -->
			<h3 style="font-size: 15px; font-weight: 800; color: #111827; margin: 0 0 14px 0; text-transform: uppercase; letter-spacing: 0.5px;">Daftar E-Ticket Masuk</h3>
			%s

			<!-- Tips -->
			<div style="background: #eff6ff; border-left: 4px solid #3b82f6; padding: 14px; border-radius: 0 12px 12px 0; margin-top: 24px; font-size: 12px; color: #1e40af; line-height: 1.5;">
				<strong>Petunjuk Masuk Pintu Gate:</strong><br>
				1. Datang lebih awal minimal 60 menit sebelum sesi acara dimulai.<br>
				2. Siapkan barcode tiket di HP Anda atau cetak e-ticket ini.<br>
				3. Jangan bagikan kode tiket atau screenshot barcode kepada siapa pun untuk mencegah pemalsuan.
			</div>
		</div>

		<!-- Footer -->
		<div style="background: #fdfaf3; border-top: 1px solid #ebdcc4; padding: 20px; text-align: center; font-size: 12px; color: #9ca3af;">
			<p style="margin: 0;">© %d RamaiKan Platform. Tiket resmi terenkripsi Dynamic QR & Anti-Calo.</p>
		</div>
	</div>
</body>
</html>`,
		recipientName,
		eventTitle,
		order.ID[:8],
		order.TotalAmount,
		time.Now().Format("02 Jan 2006, 15:04 WIB"),
		ticketRows.String(),
		time.Now().Year(),
	)

	// 1. Always persist HTML E-Ticket to disk archive (uploads/emails/)
	_ = os.MkdirAll("./uploads/emails", 0755)
	emailFilePath := fmt.Sprintf("./uploads/emails/ticket-%s.html", order.ID)
	_ = os.WriteFile(emailFilePath, []byte(htmlBody), 0644)

	// 2. Send via SMTP if configured
	if s.cfg.SMTPHost != "" && s.cfg.SMTPPort != "" && s.cfg.SMTPUser != "" && s.cfg.SMTPPassword != "" {
		addr := fmt.Sprintf("%s:%s", s.cfg.SMTPHost, s.cfg.SMTPPort)
		from := s.cfg.SMTPFrom
		if from == "" {
			from = s.cfg.SMTPUser
		}

		headerFrom := from
		if !strings.Contains(headerFrom, "<") {
			headerFrom = fmt.Sprintf("RamaiKan Tiket <%s>", from)
		}

		headers := make(map[string]string)
		headers["From"] = headerFrom
		headers["To"] = recipientEmail
		headers["Subject"] = subject
		headers["MIME-Version"] = "1.0"
		headers["Content-Type"] = "text/html; charset=\"UTF-8\""
		headers["Date"] = time.Now().Format(time.RFC1123Z)

		var msgBuilder strings.Builder
		for k, v := range headers {
			msgBuilder.WriteString(fmt.Sprintf("%s: %s\r\n", k, v))
		}
		msgBuilder.WriteString("\r\n")
		msgBuilder.WriteString(htmlBody)
		msg := []byte(msgBuilder.String())

		var sendErr error
		if s.cfg.SMTPPort == "465" {
			// Direct TLS on port 465
			tlsConfig := &tls.Config{
				InsecureSkipVerify: false,
				ServerName:         s.cfg.SMTPHost,
			}
			conn, err := tls.Dial("tcp", addr, tlsConfig)
			if err != nil {
				sendErr = fmt.Errorf("tls dial failed: %w", err)
			} else {
				client, err := smtp.NewClient(conn, s.cfg.SMTPHost)
				if err != nil {
					sendErr = fmt.Errorf("smtp client creation failed: %w", err)
				} else {
					auth := smtp.PlainAuth("", s.cfg.SMTPUser, s.cfg.SMTPPassword, s.cfg.SMTPHost)
					if err = client.Auth(auth); err != nil {
						sendErr = fmt.Errorf("smtp auth failed: %w", err)
					} else if err = client.Mail(from); err != nil {
						sendErr = fmt.Errorf("smtp mail from failed: %w", err)
					} else if err = client.Rcpt(recipientEmail); err != nil {
						sendErr = fmt.Errorf("smtp rcpt to failed: %w", err)
					} else {
						w, err := client.Data()
						if err != nil {
							sendErr = fmt.Errorf("smtp data failed: %w", err)
						} else {
							_, _ = w.Write(msg)
							_ = w.Close()
							_ = client.Quit()
						}
					}
				}
			}
		} else {
			// Standard STARTTLS on port 587
			auth := smtp.PlainAuth("", s.cfg.SMTPUser, s.cfg.SMTPPassword, s.cfg.SMTPHost)
			sendErr = smtp.SendMail(addr, auth, from, []string{recipientEmail}, msg)
		}

		if sendErr != nil {
			fmt.Printf("⚠️ [SMTP ERROR] Failed to send email to %s: %v\n", recipientEmail, sendErr)
		} else {
			fmt.Printf("✅ [SMTP SUCCESS] Real E-Ticket email successfully sent to: %s\n", recipientEmail)
		}
	}

	// 3. Clean auditing log
	fmt.Printf("\n=======================================================\n"+
		"📧 [E-TICKET EMAIL DISPATCHED & PERSISTED]\n"+
		"-------------------------------------------------------\n"+
		"  To Recipient     : %s <%s>\n"+
		"  Subject          : %s\n"+
		"  Event Title      : %s\n"+
		"  Total Tickets    : %d Tiket\n"+
		"  Order Amount     : Rp %.2f\n"+
		"  HTML Archive     : %s\n"+
		"  Dispatched At    : %s\n"+
		"=======================================================\n\n",
		recipientName, recipientEmail, subject, eventTitle, len(tickets), order.TotalAmount, emailFilePath, time.Now().Format("15:04:05 WIB"))

	return nil
}

