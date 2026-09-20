package handler

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

type ChatbotHandler struct {
	chatbotService service.ChatbotService
}

func NewChatbotHandler(chatbotService service.ChatbotService) *ChatbotHandler {
	return &ChatbotHandler{
		chatbotService: chatbotService,
	}
}

type AskChatbotRequest struct {
	Message string                `json:"message" binding:"required"`
	History []service.ChatMessage `json:"history"`
}

// AskChatbot handles question answering via Gemini AI or intelligent fallback
func (h *ChatbotHandler) AskChatbot(c *gin.Context) {
	var req AskChatbotRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Pesan pertanyaan tidak boleh kosong",
		})
		return
	}

	trimmedMsg := strings.TrimSpace(req.Message)
	if trimmedMsg == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Pesan pertanyaan tidak boleh kosong",
		})
		return
	}

	resp, err := h.chatbotService.Ask(c.Request.Context(), trimmedMsg, req.History)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memproses pertanyaan",
			"error":   err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    resp,
	})
}

// GetChatbotConfig returns configuration such as WhatsApp CS number and starter questions
func (h *ChatbotHandler) GetChatbotConfig(c *gin.Context) {
	cfg := h.chatbotService.GetConfig()
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    cfg,
	})
}
