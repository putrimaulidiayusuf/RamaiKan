package handler

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/putrimaulidiayusuf/ramaikan-backend/internal/service"
)

// VenueHandler handles HTTP requests related to Venue operations.
type VenueHandler struct {
	venueSvc service.VenueService
}

// NewVenueHandler creates a new VenueHandler.
func NewVenueHandler(venueSvc service.VenueService) *VenueHandler {
	return &VenueHandler{venueSvc: venueSvc}
}

func (h *VenueHandler) respondError(c *gin.Context, status int, code, message string) {
	reqID := c.GetHeader("X-Request-ID")
	if reqID == "" {
		reqID = uuid.New().String()
	}

	c.JSON(status, gin.H{
		"success": false,
		"error": gin.H{
			"code":    code,
			"message": message,
		},
		"requestId": reqID,
	})
}

// CreateVenue handles creating a new venue.
// POST /api/v1/organizer/venues
func (h *VenueHandler) CreateVenue(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	var req service.CreateVenueRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	venue, err := h.venueSvc.CreateVenue(userID, &req)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"data":    mapVenueDTO(venue),
	})
}

// ListVenues handles listing organizer's venues.
// GET /api/v1/organizer/venues
func (h *VenueHandler) ListVenues(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)

	page := 1
	limit := 10

	if pageStr := c.Query("page"); pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
	}
	if limitStr := c.Query("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 {
			limit = l
		}
	}

	venues, total, err := h.venueSvc.ListVenues(userID, page, limit)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	totalPages := int(math.Ceil(float64(total) / float64(limit)))
	if totalPages == 0 {
		totalPages = 1
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapVenueDTOs(venues),
		"pagination": gin.H{
			"totalItems": total,
			"page":       page,
			"limit":      limit,
			"totalPages": totalPages,
		},
	})
}

// GetVenue handles retrieving venue detail.
// GET /api/v1/organizer/venues/:id
func (h *VenueHandler) GetVenue(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	venueID := c.Param("id")

	venue, err := h.venueSvc.GetVenue(userID, venueID)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrVenueNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The requested venue was not found or is outside your tenant.")
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapVenueDTO(venue),
	})
}

// UpdateVenue handles updating venue properties.
// PATCH /api/v1/organizer/venues/:id
func (h *VenueHandler) UpdateVenue(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	venueID := c.Param("id")

	var req service.UpdateVenueRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
		return
	}

	venue, err := h.venueSvc.UpdateVenue(userID, venueID, &req)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrVenueNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The requested venue was not found or is outside your tenant.")
			return
		}
		if errors.Is(err, service.ErrVenueHasActive) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    mapVenueDTO(venue),
	})
}

// DeleteVenue handles logical deactivation of a venue.
// DELETE /api/v1/organizer/venues/:id
func (h *VenueHandler) DeleteVenue(c *gin.Context) {
	userIDVal, _ := c.Get("userId")
	userID := userIDVal.(string)
	venueID := c.Param("id")

	err := h.venueSvc.DeleteVenue(userID, venueID)
	if err != nil {
		if errors.Is(err, service.ErrNotAnOrganizer) {
			h.respondError(c, http.StatusForbidden, "FORBIDDEN", "User does not have an organizer profile.")
			return
		}
		if errors.Is(err, service.ErrVenueNotFound) {
			h.respondError(c, http.StatusNotFound, "RESOURCE_NOT_FOUND", "The requested venue was not found or is outside your tenant.")
			return
		}
		if errors.Is(err, service.ErrVenueHasActive) {
			h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", err.Error())
			return
		}
		h.respondError(c, http.StatusInternalServerError, "INTERNAL_ERROR", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
	})
}

// ResolveGmapsRequest defines the payload for resolving a Google Maps link.
type ResolveGmapsRequest struct {
	URL string `json:"url" binding:"required"`
}

// ResolvedLocationDTO represents the parsed location result.
type ResolvedLocationDTO struct {
	Lat     float64 `json:"lat"`
	Lng     float64 `json:"lng"`
	Name    string  `json:"name,omitempty"`
	Address string  `json:"address,omitempty"`
	City    string  `json:"city,omitempty"`
}

func parseCoordinatesFromText(rawText string) *ResolvedLocationDTO {
	raw := strings.TrimSpace(rawText)
	if raw == "" {
		return nil
	}

	// If iframe tag, extract src
	if strings.Contains(raw, "<iframe") {
		iframeRegex := regexp.MustCompile(`src=["']([^"']+)["']`)
		if m := iframeRegex.FindStringSubmatch(raw); len(m) == 2 {
			raw = m[1]
		}
	}

	decoded, err := url.QueryUnescape(raw)
	if err != nil {
		decoded = raw
	}

	// Pattern 1: Raw decimal coordinates "-6.2183, 106.8025" or "-6.2183 106.8025"
	coordRegex := regexp.MustCompile(`(-?\d+\.\d+)\s*[, ]\s*(-?\d+\.\d+)`)
	if m := coordRegex.FindStringSubmatch(decoded); len(m) == 3 {
		lat, _ := strconv.ParseFloat(m[1], 64)
		lng, _ := strconv.ParseFloat(m[2], 64)
		if lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 {
			return &ResolvedLocationDTO{Lat: lat, Lng: lng}
		}
	}

	// Pattern 2: /@lat,lng (e.g. /@ -6.2183387,106.8018375,17z)
	atRegex := regexp.MustCompile(`@(-?\d+\.\d+),(-?\d+\.\d+)`)
	if m := atRegex.FindStringSubmatch(decoded); len(m) == 3 {
		lat, _ := strconv.ParseFloat(m[1], 64)
		lng, _ := strconv.ParseFloat(m[2], 64)
		if lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 {
			return &ResolvedLocationDTO{Lat: lat, Lng: lng}
		}
	}

	// Pattern 3: ?q=lat,lng or &query=lat,lng or center=lat,lng or ll=lat,lng
	qRegex := regexp.MustCompile(`[?&](?:q|query|ll|center)=(-?\d+\.\d+)[, ]+(-?\d+\.\d+)`)
	if m := qRegex.FindStringSubmatch(decoded); len(m) == 3 {
		lat, _ := strconv.ParseFloat(m[1], 64)
		lng, _ := strconv.ParseFloat(m[2], 64)
		if lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 {
			return &ResolvedLocationDTO{Lat: lat, Lng: lng}
		}
	}

	// Pattern 4: !3dlat and !(2d|4d)lng in any sequence
	latRegex := regexp.MustCompile(`!3d(-?\d+\.\d+)`)
	lngRegex := regexp.MustCompile(`!(?:2d|4d)(-?\d+\.\d+)`)
	mLat := latRegex.FindStringSubmatch(decoded)
	mLng := lngRegex.FindStringSubmatch(decoded)
	if len(mLat) == 2 && len(mLng) == 2 {
		lat, _ := strconv.ParseFloat(mLat[1], 64)
		lng, _ := strconv.ParseFloat(mLng[1], 64)
		if lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 {
			return &ResolvedLocationDTO{Lat: lat, Lng: lng}
		}
	}

	// Pattern 5: staticmap center in HTML or URL
	staticRegex := regexp.MustCompile(`staticmap\?center=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)`)
	if m := staticRegex.FindStringSubmatch(decoded); len(m) == 3 {
		lat, _ := strconv.ParseFloat(m[1], 64)
		lng, _ := strconv.ParseFloat(m[2], 64)
		if lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 {
			return &ResolvedLocationDTO{Lat: lat, Lng: lng}
		}
	}

	// Pattern 6: center=(-?\d+\.\d+),(-?\d+\.\d+)
	centerRegex := regexp.MustCompile(`center=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)`)
	if m := centerRegex.FindStringSubmatch(decoded); len(m) == 3 {
		lat, _ := strconv.ParseFloat(m[1], 64)
		lng, _ := strconv.ParseFloat(m[2], 64)
		if lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 {
			return &ResolvedLocationDTO{Lat: lat, Lng: lng}
		}
	}

	return nil
}

func parseCoordinatesFromHTML(bodyStr string) *ResolvedLocationDTO {
	// Pattern A: staticmap center in HTML
	staticRegex := regexp.MustCompile(`staticmap\?center=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)`)
	if m := staticRegex.FindStringSubmatch(bodyStr); len(m) == 3 {
		lat, _ := strconv.ParseFloat(m[1], 64)
		lng, _ := strconv.ParseFloat(m[2], 64)
		if lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 {
			return &ResolvedLocationDTO{Lat: lat, Lng: lng}
		}
	}

	// Pattern B: window.APP_INITIALIZATION_STATE [[[..., lng, lat
	initStateRegex := regexp.MustCompile(`window\.APP_INITIALIZATION_STATE=\[\[\[[^,]+,(-?\d+\.\d+),(-?\d+\.\d+)`)
	if m := initStateRegex.FindStringSubmatch(bodyStr); len(m) == 3 {
		v1, _ := strconv.ParseFloat(m[1], 64)
		v2, _ := strconv.ParseFloat(m[2], 64)
		if v2 >= -90 && v2 <= 90 && v1 >= -180 && v1 <= 180 {
			return &ResolvedLocationDTO{Lat: v2, Lng: v1}
		}
	}

	// Pattern C: /@lat,lng in HTML
	atRegex := regexp.MustCompile(`/@(-?\d+\.\d+),(-?\d+\.\d+)`)
	if m := atRegex.FindStringSubmatch(bodyStr); len(m) == 3 {
		lat, _ := strconv.ParseFloat(m[1], 64)
		lng, _ := strconv.ParseFloat(m[2], 64)
		if lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 {
			return &ResolvedLocationDTO{Lat: lat, Lng: lng}
		}
	}

	// Pattern D: !3dlat and !(?:2d|4d)lng in HTML
	latRegex := regexp.MustCompile(`!3d(-?\d+\.\d+)`)
	lngRegex := regexp.MustCompile(`!(?:2d|4d)(-?\d+\.\d+)`)
	mLat := latRegex.FindStringSubmatch(bodyStr)
	mLng := lngRegex.FindStringSubmatch(bodyStr)
	if len(mLat) == 2 && len(mLng) == 2 {
		lat, _ := strconv.ParseFloat(mLat[1], 64)
		lng, _ := strconv.ParseFloat(mLng[1], 64)
		if lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 {
			return &ResolvedLocationDTO{Lat: lat, Lng: lng}
		}
	}

	return nil
}

func cleanPlaceName(rawName string) string {
	clean := regexp.MustCompile(`^[A-Z0-9]{4,8}[\s\+][A-Z0-9]{2,4}\s*`).ReplaceAllString(rawName, "")
	return strings.TrimSpace(clean)
}

func reverseGeocodeWithNominatim(lat, lng float64) (string, string) {
	client := &http.Client{Timeout: 4 * time.Second}
	reqURL := fmt.Sprintf("https://nominatim.openstreetmap.org/reverse?format=json&lat=%f&lon=%f&zoom=18&addressdetails=1", lat, lng)
	req, err := http.NewRequest("GET", reqURL, nil)
	if err != nil {
		return "", ""
	}
	req.Header.Set("User-Agent", "RamaiKan/1.0 (info@ramaikan.com)")

	resp, err := client.Do(req)
	if err != nil {
		return "", ""
	}
	defer resp.Body.Close()

	var data struct {
		DisplayName string `json:"display_name"`
		Address     struct {
			City         string `json:"city"`
			CityDistrict string `json:"city_district"`
			County       string `json:"county"`
			State        string `json:"state"`
		} `json:"address"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&data); err != nil {
		return "", ""
	}

	city := data.Address.City
	if city == "" {
		city = data.Address.CityDistrict
	}
	if city == "" {
		city = data.Address.County
	}
	if city == "" {
		city = data.Address.State
	}

	return data.DisplayName, city
}

func extractPlaceNameFromURL(rawURL string) string {
	decoded, _ := url.QueryUnescape(rawURL)
	placeRegex := regexp.MustCompile(`/maps/place/([^/@?]+)`)
	if m := placeRegex.FindStringSubmatch(decoded); len(m) == 2 {
		name := strings.ReplaceAll(m[1], "+", " ")
		return strings.TrimSpace(name)
	}
	qRegex := regexp.MustCompile(`[?&](?:q|query)=([^&]+)`)
	if m := qRegex.FindStringSubmatch(decoded); len(m) == 2 {
		name := strings.ReplaceAll(m[1], "+", " ")
		if !regexp.MustCompile(`^-?\d+\.\d+`).MatchString(name) {
			return strings.TrimSpace(name)
		}
	}
	return ""
}

func geocodePlaceNameWithNominatim(name string) (*ResolvedLocationDTO, error) {
	if strings.TrimSpace(name) == "" {
		return nil, errors.New("empty place name")
	}

	client := &http.Client{Timeout: 5 * time.Second}
	reqURL := fmt.Sprintf("https://nominatim.openstreetmap.org/search?format=json&q=%s&limit=1", url.QueryEscape(name))
	req, err := http.NewRequest("GET", reqURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "RamaiKan/1.0 (info@ramaikan.com)")

	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("nominatim returned status %d", resp.StatusCode)
	}

	var results []struct {
		Lat         string `json:"lat"`
		Lon         string `json:"lon"`
		DisplayName string `json:"display_name"`
		Name        string `json:"name"`
		Address     struct {
			City         string `json:"city"`
			CityDistrict string `json:"city_district"`
			County       string `json:"county"`
			State        string `json:"state"`
		} `json:"address"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&results); err != nil {
		return nil, err
	}

	if len(results) == 0 {
		return nil, errors.New("place not found")
	}

	lat, _ := strconv.ParseFloat(results[0].Lat, 64)
	lng, _ := strconv.ParseFloat(results[0].Lon, 64)
	city := results[0].Address.City
	if city == "" {
		city = results[0].Address.CityDistrict
	}
	if city == "" {
		city = results[0].Address.County
	}
	if city == "" {
		city = results[0].Address.State
	}

	displayName := results[0].DisplayName
	resName := results[0].Name
	if resName == "" {
		resName = name
	}

	return &ResolvedLocationDTO{
		Lat:     lat,
		Lng:     lng,
		Name:    resName,
		Address: displayName,
		City:    city,
	}, nil
}

// ResolveGmaps resolves a Google Maps URL, shortlink (maps.app.goo.gl), embed code, or coordinates into lat/lng.
// POST /api/v1/venues/resolve-gmaps
func (h *VenueHandler) ResolveGmaps(c *gin.Context) {
	var req ResolveGmapsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "URL Google Maps wajib diisi.")
		return
	}

	inputURL := strings.TrimSpace(req.URL)
	if inputURL == "" {
		h.respondError(c, http.StatusBadRequest, "VALIDATION_ERROR", "URL Google Maps tidak boleh kosong.")
		return
	}

	// Helper to send response with enriched details (clean name, reverse geocoded address/city if needed)
	sendResolved := func(loc *ResolvedLocationDTO) {
		if loc.Name != "" {
			loc.Name = cleanPlaceName(loc.Name)
		}
		if loc.Address == "" || loc.City == "" {
			addr, city := reverseGeocodeWithNominatim(loc.Lat, loc.Lng)
			if loc.Address == "" {
				loc.Address = addr
			}
			if loc.City == "" {
				loc.City = city
			}
		}
		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"data":    loc,
		})
	}

	// 1. First attempt: Direct coordinate parsing from input text
	if direct := parseCoordinatesFromText(inputURL); direct != nil {
		if placeName := extractPlaceNameFromURL(inputURL); placeName != "" {
			direct.Name = placeName
		}
		sendResolved(direct)
		return
	}

	// 2. Second attempt: If it is an HTTP/HTTPS URL, follow redirects (resolves shortlinks like maps.app.goo.gl)
	if strings.HasPrefix(inputURL, "http://") || strings.HasPrefix(inputURL, "https://") {
		client := &http.Client{
			Timeout: 10 * time.Second,
		}

		httpReq, err := http.NewRequestWithContext(c.Request.Context(), "GET", inputURL, nil)
		if err == nil {
			// Using curl User-Agent ensures Google sends 302 Found redirect for maps.app.goo.gl
			// instead of an interstitial JavaScript page
			httpReq.Header.Set("User-Agent", "curl/8.4.0")
			resp, err := client.Do(httpReq)
			if err == nil {
				defer resp.Body.Close()
				finalURL := resp.Request.URL.String()

				// Try coordinate extraction from final redirected URL
				if coords := parseCoordinatesFromText(finalURL); coords != nil {
					if placeName := extractPlaceNameFromURL(finalURL); placeName != "" {
						coords.Name = placeName
					}
					sendResolved(coords)
					return
				}

				// Try coordinate extraction from HTML response body
				bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 512*1024))
				bodyStr := string(bodyBytes)
				if coords := parseCoordinatesFromHTML(bodyStr); coords != nil {
					if placeName := extractPlaceNameFromURL(finalURL); placeName != "" {
						coords.Name = placeName
					}
					sendResolved(coords)
					return
				}

				// Fallback to place name in final URL
				if placeName := extractPlaceNameFromURL(finalURL); placeName != "" {
					if geocoded, err := geocodePlaceNameWithNominatim(cleanPlaceName(placeName)); err == nil && geocoded != nil {
						sendResolved(geocoded)
						return
					}
				}
			}
		}
	}

	// 3. Third attempt: Place name in input URL
	if placeName := extractPlaceNameFromURL(inputURL); placeName != "" {
		if geocoded, err := geocodePlaceNameWithNominatim(cleanPlaceName(placeName)); err == nil && geocoded != nil {
			sendResolved(geocoded)
			return
		}
	}

	h.respondError(c, http.StatusBadRequest, "GMAPS_PARSE_FAILED", "Tidak dapat mendeteksi koordinat dari tautan Google Maps tersebut. Pastikan tautan valid atau gunakan fitur pencarian pada tab '1. Lewat Peta'.")
}
