'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Bot, X, Send, Sparkles, HelpCircle,
  ChevronDown, ExternalLink, RotateCcw,
} from 'lucide-react';

interface MessageItem {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  isAiPowered?: boolean;
}

const DEFAULT_GREETING =
  'Halo! Selamat datang di RamaiKan. Saya Asisten AI RamaiKan. Ada yang bisa saya bantu seputar fitur platform, tiket, kemitraan event, atau layanan kami?';

function createChatMessage(
  prefix: 'user' | 'bot',
  role: 'user' | 'model',
  content: string,
  isAiPowered?: boolean
): MessageItem {
  const now = new Date();
  return {
    id: `${prefix}-${now.getTime()}`,
    role,
    content,
    timestamp: now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    ...(isAiPowered !== undefined ? { isAiPowered } : {}),
  };
}

export const LandingChatbot: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: 'welcome-1',
      role: 'model',
      content: DEFAULT_GREETING,
      timestamp: 'Sekarang',
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [whatsAppNumber, setWhatsAppNumber] = useState<string>(
    () => process.env.NEXT_PUBLIC_WHATSAPP_CS_NUMBER || ''
  );

  // Draggable FAB state
  const [position, setPosition] = useState<{ x: number; y: number } | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('ramaikan_chatbot_fab_pos');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
            return parsed;
          }
        }
      } catch {}
    }
    return null;
  });
  const [isDragging, setIsDragging] = useState(false);
  const fabRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<{ startX: number; startY: number; initialLeft: number; initialTop: number } | null>(null);
  const hasDraggedRef = useRef(false);
  const currentPosRef = useRef<{ x: number; y: number } | null>(position);

  // Chat window dragging state
  const chatWindowRef = useRef<HTMLDivElement>(null);
  const headerDragStartRef = useRef<{ startX: number; startY: number; initialLeft: number; initialTop: number } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep currentPosRef in sync
  useEffect(() => {
    currentPosRef.current = position;
  }, [position]);

  // Keep FAB inside viewport when window is resized
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => {
        if (!prev) return null;
        const width = fabRef.current?.offsetWidth || 60;
        const height = fabRef.current?.offsetHeight || 60;
        const padding = 12;
        const maxX = window.innerWidth - width - padding;
        const maxY = window.innerHeight - height - padding;
        const clampedX = Math.max(padding, Math.min(prev.x, maxX));
        const clampedY = Math.max(padding, Math.min(prev.y, maxY));
        if (clampedX !== prev.x || clampedY !== prev.y) {
          const updated = { x: clampedX, y: clampedY };
          try {
            localStorage.setItem('ramaikan_chatbot_fab_pos', JSON.stringify(updated));
          } catch {}
          return updated;
        }
        return prev;
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!fabRef.current) return;

    const rect = fabRef.current.getBoundingClientRect();
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialLeft: rect.left,
      initialTop: rect.top,
    };
    hasDraggedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || !fabRef.current) return;
    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;

    if (!hasDraggedRef.current && Math.hypot(dx, dy) > 5) {
      hasDraggedRef.current = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    }

    if (hasDraggedRef.current) {
      const width = fabRef.current.offsetWidth || 56;
      const height = fabRef.current.offsetHeight || 56;
      const padding = 8;
      const rawX = dragStartRef.current.initialLeft + dx;
      const rawY = dragStartRef.current.initialTop + dy;
      const maxX = window.innerWidth - width - padding;
      const maxY = window.innerHeight - height - padding;
      const clampedX = Math.max(padding, Math.min(rawX, maxX));
      const clampedY = Math.max(padding, Math.min(rawY, maxY));

      const newPos = { x: clampedX, y: clampedY };
      currentPosRef.current = newPos;
      setPosition(newPos);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hasDraggedRef.current) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}

      if (currentPosRef.current) {
        try {
          localStorage.setItem('ramaikan_chatbot_fab_pos', JSON.stringify(currentPosRef.current));
        } catch {}
      }
    }

    setTimeout(() => {
      hasDraggedRef.current = false;
      setIsDragging(false);
    }, 60);

    dragStartRef.current = null;
  };

  // Header drag handlers for Chat Window
  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button')) return;
    if (!chatWindowRef.current) return;

    const rect = chatWindowRef.current.getBoundingClientRect();
    headerDragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialLeft: rect.left,
      initialTop: rect.top,
    };
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!headerDragStartRef.current || !chatWindowRef.current) return;
    const dx = e.clientX - headerDragStartRef.current.startX;
    const dy = e.clientY - headerDragStartRef.current.startY;

    if (Math.hypot(dx, dy) > 5) {
      try {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      } catch {}

      const width = chatWindowRef.current.offsetWidth || 380;
      const height = chatWindowRef.current.offsetHeight || 500;
      const padding = 8;
      const rawX = headerDragStartRef.current.initialLeft + dx;
      const rawY = headerDragStartRef.current.initialTop + dy;
      const maxX = window.innerWidth - width - padding;
      const maxY = window.innerHeight - height - padding;
      const clampedX = Math.max(padding, Math.min(rawX, maxX));
      const clampedY = Math.max(padding, Math.min(rawY, maxY));

      const newPos = { x: clampedX, y: clampedY };
      currentPosRef.current = newPos;
      setPosition(newPos);
    }
  };

  const handleHeaderPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (headerDragStartRef.current) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
    }

    if (currentPosRef.current) {
      try {
        localStorage.setItem('ramaikan_chatbot_fab_pos', JSON.stringify(currentPosRef.current));
      } catch {}
    }

    headerDragStartRef.current = null;
  };

  const handleResetPosition = () => {
    setPosition(null);
    currentPosRef.current = null;
    try {
      localStorage.removeItem('ramaikan_chatbot_fab_pos');
    } catch {}
  };

  // Calculate dynamic style for chat window to follow bubble position
  const getChatWindowStyle = (): React.CSSProperties | undefined => {
    if (!position) return undefined;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    const chatWidth = isMinimized ? (isMobile ? 280 : 320) : (isMobile ? Math.min(window.innerWidth - 16, 400) : 400);
    const chatHeight = isMinimized ? 56 : (isMobile ? Math.min(window.innerHeight - 80, 520) : Math.min(window.innerHeight - 40, 580));

    const screenW = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const screenH = typeof window !== 'undefined' ? window.innerHeight : 768;

    let left: number;
    let top: number;

    if (position.x + chatWidth <= screenW - 12) {
      left = position.x;
    } else {
      left = Math.max(12, position.x + 56 - chatWidth);
    }
    left = Math.max(12, Math.min(left, screenW - chatWidth - 12));

    if (position.y + chatHeight <= screenH - 12) {
      top = position.y;
    } else {
      top = Math.max(12, position.y + 56 - chatHeight);
    }
    top = Math.max(12, Math.min(top, screenH - chatHeight - 12));

    return {
      left: `${left}px`,
      top: `${top}px`,
      bottom: 'auto',
      right: 'auto',
      width: `${chatWidth}px`,
      height: isMinimized ? 'auto' : `${chatHeight}px`,
      maxHeight: '85vh',
    };
  };

  const suggestedQuestions = [
    'Apa itu platform RamaiKan?',
    'Bagaimana cara membeli tiket event?',
    'Apa saja 5 kategori event resmi?',
    'Bagaimana sistem scanner gerbang & kasir POS?',
    'Bagaimana cara menghubungi CS WhatsApp?',
  ];

  // Fetch WhatsApp CS config from backend API
  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';
    fetch(`${apiUrl}/chatbot/config`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.data?.whatsAppNumber) {
          setWhatsAppNumber(data.data.whatsAppNumber);
        }
      })
      .catch(() => {});
  }, []);

  // Auto scroll
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized, isLoading]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userMsg = createChatMessage('user', 'user', text);

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsLoading(true);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';
      const history = messages
        .filter((m) => m.id !== 'welcome-1')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch(`${apiUrl}/chatbot/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history }),
      });

      const data = await res.json();
      const botReply = data?.data?.reply || 'Terima kasih atas pertanyaannya! Silakan hubungi kami via WhatsApp untuk konsultasi lebih lanjut.';
      const isAi = !!data?.data?.isAiPowered;

      if (data?.data?.whatsAppNumber) {
        setWhatsAppNumber(data.data.whatsAppNumber);
      }

      const botMsg = createChatMessage('bot', 'model', botReply, isAi);

      setMessages((prev) => [...prev, botMsg]);
    } catch {
      // Local fallback for offline/network error
      const botMsg = createChatMessage(
        'bot',
        'model',
        `Terima kasih atas pertanyaannya! RamaiKan adalah ekosistem all-in-one pengelolaan event: Tiket Digital Resmi Midtrans, Denah Kursi Interaktif, Scanner Pintu Masuk, dan Kasir POS Tenant F&B.\n\nUntuk respon langsung dari tim bantuan kami, silakan klik tombol **'Chat CS WhatsApp'** di atas.`,
        false
      );
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenWhatsApp = () => {
    const rawNumber = whatsAppNumber || process.env.NEXT_PUBLIC_WHATSAPP_CS_NUMBER || '';
    let cleanNumber = rawNumber.replace(/[^0-9]/g, '');
    if (cleanNumber.startsWith('0')) {
      cleanNumber = '62' + cleanNumber.slice(1);
    }

    const textMsg = encodeURIComponent(
      'Halo Customer Service RamaiKan! Saya tertarik dengan platform RamaiKan dan ingin bertanya informasi seputar event/kemitraan.'
    );

    if (!cleanNumber) {
      alert('Nomor WhatsApp Customer Service belum dikonfigurasi di environment (.env: WHATSAPP_CS_NUMBER / NEXT_PUBLIC_WHATSAPP_CS_NUMBER). Silakan hubungi tim kami.');
      return;
    }

    window.open(`https://wa.me/${cleanNumber}?text=${textMsg}`, '_blank', 'noopener,noreferrer');
  };

  const renderFormattedMessage = (content: string) => {
    const lines = content.split('\n');
    return (
      <div className="space-y-1 text-xs leading-relaxed">
        {lines.map((line, idx) => {
          if (!line.trim()) return <div key={idx} className="h-1" />;
          const parts = line.split(/(\*\*.*?\*\*)/g);
          const formattedLine = parts.map((part, pIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return <strong key={pIdx} className="font-bold text-inherit">{part.slice(2, -2)}</strong>;
            }
            return part;
          });

          if (line.trim().startsWith('•') || line.trim().startsWith('-')) {
            return (
              <div key={idx} className="flex items-start gap-1.5 pl-1">
                <span className="text-amber-500 font-bold shrink-0">•</span>
                <span className="flex-1">{formattedLine}</span>
              </div>
            );
          }

          return <p key={idx}>{formattedLine}</p>;
        })}
      </div>
    );
  };

  return (
    <>
      {/* Floating Action Button - Draggable */}
      {!isOpen && (
        <div
          ref={fabRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={
            position
              ? {
                  left: `${position.x}px`,
                  top: `${position.y}px`,
                  bottom: 'auto',
                  right: 'auto',
                }
              : undefined
          }
          className={`fixed z-50 flex items-center gap-2 group select-none touch-none ${
            !position ? 'bottom-6 right-6' : ''
          } ${isDragging ? 'cursor-grabbing scale-105 opacity-95' : 'cursor-pointer'} transition-transform duration-75`}
        >
          <button
            type="button"
            onClick={(e) => {
              if (hasDraggedRef.current) {
                e.preventDefault();
                e.stopPropagation();
                return;
              }
              setIsOpen(true);
              setIsMinimized(false);
            }}
            className="hidden sm:flex items-center gap-1.5 rounded-full bg-stone-900 dark:bg-[#200c10] px-3.5 py-1.5 text-xs font-bold text-white shadow-xl border border-amber-500/30 cursor-pointer hover:scale-105 transition"
          >
            <Sparkles className="h-3 w-3 text-amber-400 animate-spin" style={{ animationDuration: '4s' }} />
            <span>Tanya AI & CS</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              if (hasDraggedRef.current) {
                e.preventDefault();
                e.stopPropagation();
                return;
              }
              setIsOpen(true);
              setIsMinimized(false);
            }}
            aria-label="Buka Chatbot RamaiKan"
            className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-2xl shadow-red-500/40 ring-4 ring-white/90 dark:ring-[#140709] transition-all duration-300 hover:scale-110 active:scale-95 cursor-pointer"
          >
            <Bot className="h-7 w-7 transition-transform group-hover:rotate-12 pointer-events-none" />
            <span className="absolute top-1 right-1 flex h-3.5 w-3.5 pointer-events-none">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#140709]" />
            </span>
          </button>
        </div>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div
          ref={chatWindowRef}
          style={getChatWindowStyle()}
          className={`fixed z-50 transition-all duration-200 ${
            !position
              ? isMinimized
                ? 'bottom-6 right-6 w-80'
                : 'bottom-4 right-2 left-2 sm:left-auto sm:right-6 sm:bottom-6 w-auto sm:w-[400px] h-[520px] sm:h-[580px] max-h-[85vh]'
              : ''
          } flex flex-col rounded-3xl border border-amber-200/80 bg-[#fffdfa] shadow-2xl dark:border-amber-900/40 dark:bg-[#18090c] overflow-hidden backdrop-blur-xl`}
        >
          {/* Header - Draggable */}
          <div
            onPointerDown={handleHeaderPointerDown}
            onPointerMove={handleHeaderPointerMove}
            onPointerUp={handleHeaderPointerUp}
            onPointerCancel={handleHeaderPointerUp}
            className="flex items-center justify-between bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-4 py-3.5 text-white shrink-0 shadow-md cursor-grab active:cursor-grabbing select-none touch-none"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md shrink-0">
                <Bot className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-black text-white truncate">
                  RamaiKan AI Assistant
                </h3>
                <p className="text-[10px] text-white/80 truncate">
                  Bantuan Fitur, Tiket & Customer Service
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleOpenWhatsApp}
                title="Hubungi CS WhatsApp"
                className="flex items-center gap-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-2.5 py-1 text-[11px] font-black text-white transition active:scale-95 cursor-pointer"
              >
                <span>💬 CS WA</span>
              </button>

              {/* Reset Bubble Position (if moved) */}
              {position && (
                <button
                  type="button"
                  onClick={handleResetPosition}
                  title="Kembalikan posisi bubble ke sudut kanan bawah"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white/90 hover:bg-white/25 active:scale-95 transition cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsMinimized(!isMinimized)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white/90 hover:bg-white/25 active:scale-95 transition cursor-pointer"
              >
                <ChevronDown className={`h-4 w-4 transition-transform ${isMinimized ? 'rotate-180' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white/90 hover:bg-white/25 active:scale-95 transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* WhatsApp Alert Banner */}
              <div className="flex items-center justify-between border-b border-amber-200/50 bg-amber-50/70 px-3.5 py-2 text-[11px] text-amber-900 dark:border-amber-900/30 dark:bg-[#250d12] dark:text-amber-200 shrink-0">
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">● Official WhatsApp:</span>
                <button
                  type="button"
                  onClick={handleOpenWhatsApp}
                  className="flex items-center gap-1 font-bold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 underline cursor-pointer"
                >
                  <span>Chat dengan Tim Support</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </button>
              </div>

              {/* Message List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-[#faf6ee]/50 to-white dark:from-[#1c0a0e]/40 dark:to-[#140608]">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-start gap-2 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          isUser
                            ? 'bg-gradient-to-tr from-amber-500 to-orange-500 text-white'
                            : 'bg-gradient-to-tr from-red-600 to-rose-600 text-white shadow-xs'
                        }`}
                      >
                        {isUser ? 'U' : <Bot className="h-3.5 w-3.5" />}
                      </div>

                      <div className={`flex flex-col max-w-[80%] ${isUser ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`rounded-2xl p-3 shadow-xs ${
                            isUser
                              ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white rounded-tr-xs'
                              : 'bg-white dark:bg-[#200c10] border border-stone-200/80 dark:border-[#381015] text-stone-800 dark:text-[#decbaa] rounded-tl-xs'
                          }`}
                        >
                          {renderFormattedMessage(msg.content)}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 px-1 text-[9px] text-stone-400">
                          <span>{msg.timestamp}</span>
                          {!isUser && msg.isAiPowered && (
                            <span className="flex items-center gap-0.5 text-amber-600 font-bold">
                              • <Sparkles className="h-2 w-2" /> Gemini AI
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {isLoading && (
                  <div className="flex items-start gap-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-red-600 to-rose-600 text-white">
                      <Bot className="h-3.5 w-3.5" />
                    </div>
                    <div className="rounded-2xl rounded-tl-xs bg-white dark:bg-[#200c10] border border-stone-200/80 dark:border-[#381015] px-3.5 py-2.5 shadow-xs flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-red-500 animate-bounce" />
                      <span className="h-2 w-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="h-2 w-2 rounded-full bg-rose-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                      <span className="text-[10px] font-bold text-stone-400 ml-1">Mengetik...</span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Questions */}
              <div className="border-t border-stone-100 bg-stone-50/70 p-2.5 dark:border-[#381015] dark:bg-[#1a0a0d] shrink-0">
                <div className="flex items-center gap-1 mb-1 px-1 text-[10px] font-bold text-stone-500 uppercase">
                  <HelpCircle className="h-3 w-3 text-amber-500" />
                  <span>Pertanyaan Cepat:</span>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {suggestedQuestions.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSendMessage(q)}
                      disabled={isLoading}
                      className="rounded-xl border border-amber-200/70 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 shadow-2xs hover:bg-amber-50 dark:border-amber-900/50 dark:bg-[#220d11] dark:text-[#decbaa] transition whitespace-nowrap active:scale-95 cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Footer */}
              <div className="border-t border-stone-200/80 bg-white p-3 dark:border-[#381015] dark:bg-[#18090c] shrink-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Tulis pertanyaan seputar RamaiKan..."
                    disabled={isLoading}
                    className="flex-1 rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-red-500/20 dark:border-[#381015] dark:bg-[#200c10] dark:text-[#fff8eb]"
                  />
                  <button
                    type="submit"
                    disabled={!inputValue.trim() || isLoading}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md hover:from-red-700 transition disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};

export default LandingChatbot;
