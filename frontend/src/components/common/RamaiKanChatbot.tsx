import React, { useState, useEffect, useRef } from 'react';
import {
  Bot, X, Send, Sparkles,
  HelpCircle, RefreshCw, ChevronDown, Check,
  ExternalLink, User, RotateCcw,
} from 'lucide-react';
import chatbotService, { type ChatMessage, type ChatbotConfig } from '../../api/chatbotService';
import useAuthStore from '../../stores/useAuthStore';

interface MessageItem {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  isAiPowered?: boolean;
}

export const RamaiKanChatbot: React.FC = () => {
  const { user } = useAuthStore();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [config, setConfig] = useState<ChatbotConfig | null>(null);
  const [hasUnread, setHasUnread] = useState(false);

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
    const chatWidth = isMinimized ? (isMobile ? 280 : 320) : (isMobile ? Math.min(window.innerWidth - 16, 410) : 410);
    const chatHeight = isMinimized ? 56 : (isMobile ? Math.min(window.innerHeight - 80, 540) : Math.min(window.innerHeight - 40, 600));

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

  // Load config on mount
  useEffect(() => {
    chatbotService.getConfig().then((cfg) => {
      setConfig(cfg);
      if (messages.length === 0) {
        const greeting = cfg.defaultGreeting || 'Halo! Saya Asisten RamaiKan. Ada yang bisa saya bantu?';
        setMessages([
          {
            id: 'welcome-1',
            role: 'model',
            content: greeting,
            timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            isAiPowered: cfg.hasApiKey,
          },
        ]);
      }
    });
  }, []);

  // Auto scroll
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized, isLoading]);

  // Focus input on open
  useEffect(() => {
    if (isOpen && !isMinimized) {
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [isOpen, isMinimized]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userTimestamp = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const userMsg: MessageItem = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: userTimestamp,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsLoading(true);

    try {
      // Build history
      const history: ChatMessage[] = messages
        .filter((m) => m.id !== 'welcome-1')
        .slice(-6)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const res = await chatbotService.askChatbot(text, history);

      const botTimestamp = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      const botMsg: MessageItem = {
        id: `bot-${Date.now()}`,
        role: 'model',
        content: res.reply,
        timestamp: botTimestamp,
        isAiPowered: res.isAiPowered,
      };

      setMessages((prev) => [...prev, botMsg]);

      // Update WhatsApp number if returned
      if (res.whatsAppNumber && config) {
        setConfig((prev) => prev ? { ...prev, whatsAppNumber: res.whatsAppNumber! } : null);
      }
    } catch {
      const errorMsg: MessageItem = {
        id: `err-${Date.now()}`,
        role: 'model',
        content: 'Maaf, terjadi kesalahan teknis saat memproses pesan Anda. Silakan coba kembali atau hubungi Customer Service via WhatsApp.',
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        isAiPowered: false,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleOpenWhatsApp = () => {
    const rawNumber = config?.whatsAppNumber || import.meta.env.VITE_WHATSAPP_CS_NUMBER || '';
    let cleanNumber = rawNumber.replace(/[^0-9]/g, '');
    if (cleanNumber.startsWith('0')) {
      cleanNumber = '62' + cleanNumber.slice(1);
    }

    const roleText = user?.role ? `sebagai ${user.role}` : '';
    const textMsg = encodeURIComponent(
      `Halo Customer Service RamaiKan! Saya butuh bantuan informasi/kendala teknis ${roleText} di platform RamaiKan.`
    );

    if (!cleanNumber) {
      alert('Nomor WhatsApp Customer Service belum dikonfigurasi di file environment (.env: WHATSAPP_CS_NUMBER / VITE_WHATSAPP_CS_NUMBER). Silakan hubungi admin sistem.');
      return;
    }

    window.open(`https://wa.me/${cleanNumber}?text=${textMsg}`, '_blank', 'noopener,noreferrer');
  };

  const handleResetChat = () => {
    const greeting = config?.defaultGreeting || 'Halo! Saya Asisten RamaiKan. Ada yang bisa saya bantu?';
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'model',
        content: greeting,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        isAiPowered: config?.hasApiKey,
      },
    ]);
  };

  // Helper formatting for bold and lists
  const renderFormattedMessage = (content: string) => {
    const lines = content.split('\n');
    return (
      <div className="space-y-1.5 text-xs sm:text-[13px] leading-relaxed">
        {lines.map((line, idx) => {
          if (!line.trim()) return <div key={idx} className="h-1" />;

          // Process bold text
          const parts = line.split(/(\*\*.*?\*\*)/g);
          const formattedLine = parts.map((part, pIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return <strong key={pIdx} className="font-bold text-inherit">{part.slice(2, -2)}</strong>;
            }
            return part;
          });

          // Check if bullet point
          if (line.trim().startsWith('•') || line.trim().startsWith('-')) {
            return (
              <div key={idx} className="flex items-start gap-1.5 pl-1">
                <span className="text-amber-500 font-bold shrink-0 leading-tight">•</span>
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
      {/* Floating Action Button (FAB) - Draggable */}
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
          className={`fixed z-40 flex items-center gap-2 group select-none touch-none ${
            !position ? 'bottom-20 right-4 sm:bottom-6 sm:right-6' : ''
          } ${isDragging ? 'cursor-grabbing scale-105 opacity-95' : 'cursor-pointer'} transition-transform duration-75`}
        >
          {/* Subtle Label Tooltip */}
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
              setHasUnread(false);
            }}
            className="hidden sm:flex items-center gap-1.5 rounded-full bg-gradient-to-r from-stone-900 to-stone-800 dark:from-[#2d1218] dark:to-[#1a0a0d] px-3.5 py-1.5 text-xs font-bold text-white shadow-xl border border-amber-500/30 opacity-90 transition group-hover:opacity-100 group-hover:scale-105 cursor-pointer"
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
              setHasUnread(false);
            }}
            aria-label="Buka Chatbot RamaiKan"
            className="relative flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-xl shadow-red-500/30 ring-4 ring-white/80 dark:ring-[#1a0a0d] transition-all duration-300 hover:scale-110 active:scale-95 cursor-pointer"
          >
            <Bot className="h-7 w-7 transition-transform group-hover:rotate-12 pointer-events-none" />
            
            {/* Online Green Indicator Dot */}
            <span className="absolute top-1 right-1 flex h-3.5 w-3.5 pointer-events-none">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#1a0a0d]" />
            </span>

            {/* Unread badge */}
            {hasUnread && (
              <span className="absolute -top-1 -left-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-slate-900 shadow-md pointer-events-none">
                !
              </span>
            )}
          </button>
        </div>
      )}

      {/* Chatbot Window */}
      {isOpen && (
        <div
          ref={chatWindowRef}
          style={getChatWindowStyle()}
          className={`fixed z-50 transition-all duration-200 ${
            !position
              ? isMinimized
                ? 'bottom-20 right-4 sm:bottom-6 sm:right-6 w-72 sm:w-80'
                : 'bottom-20 right-2 left-2 sm:left-auto sm:right-6 sm:bottom-6 w-auto sm:w-[410px] h-[540px] sm:h-[600px] max-h-[85vh]'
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
              <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md shrink-0 shadow-inner">
                <Bot className="h-6 w-6 text-white pointer-events-none" />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-red-600" />
              </div>
              <div className="min-w-0 pointer-events-none">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs sm:text-sm font-black text-white truncate">
                    RamaiKan AI Assistant
                  </h3>
                  <span className="rounded-full bg-white/20 px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider backdrop-blur-sm shrink-0">
                    24/7
                  </span>
                </div>
                <p className="text-[10px] text-white/80 truncate">
                  Bantuan Tiket, Event & Layanan CS
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {/* WhatsApp Direct CS Button */}
              <button
                type="button"
                onClick={handleOpenWhatsApp}
                title="Hubungi Customer Service via WhatsApp"
                className="flex items-center gap-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-95 px-2.5 py-1 text-[11px] font-black text-white shadow-xs transition cursor-pointer"
              >
                <span className="text-sm">💬</span>
                <span className="hidden xs:inline">CS WA</span>
              </button>

              {/* Reset Chat Messages */}
              <button
                type="button"
                onClick={handleResetChat}
                title="Mulai Ulang Percakapan"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white/90 hover:bg-white/25 active:scale-95 transition cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>

              {/* Reset Bubble Position (if moved) */}
              {position && (
                <button
                  type="button"
                  onClick={handleResetPosition}
                  title="Kembalikan posisi ke default (sudut kanan bawah)"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white/90 hover:bg-white/25 active:scale-95 transition cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Minimize */}
              <button
                type="button"
                onClick={() => setIsMinimized(!isMinimized)}
                title={isMinimized ? 'Perbesar' : 'Perkecil'}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white/90 hover:bg-white/25 active:scale-95 transition cursor-pointer"
              >
                <ChevronDown className={`h-4 w-4 transition-transform ${isMinimized ? 'rotate-180' : ''}`} />
              </button>

              {/* Close */}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Tutup Chat"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white/90 hover:bg-white/25 active:scale-95 transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* WhatsApp CS Top Alert Banner */}
              <div className="flex items-center justify-between border-b border-amber-200/50 bg-amber-50/70 px-3.5 py-2 text-[11px] text-amber-900 dark:border-amber-900/30 dark:bg-[#250d12] dark:text-amber-200 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">● Official Support:</span>
                  <span className="truncate">Butuh penanganan admin?</span>
                </div>
                <button
                  type="button"
                  onClick={handleOpenWhatsApp}
                  className="flex items-center gap-1 font-bold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 underline shrink-0 cursor-pointer"
                >
                  <span>Chat WhatsApp</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </button>
              </div>

              {/* Message List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-gradient-to-b from-[#faf6ee]/50 to-white dark:from-[#1c0a0e]/40 dark:to-[#140608]">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-start gap-2 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      {/* Avatar */}
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          isUser
                            ? 'bg-gradient-to-tr from-amber-500 to-orange-500 text-white'
                            : 'bg-gradient-to-tr from-red-600 to-rose-600 text-white shadow-xs'
                        }`}
                      >
                        {isUser ? (
                          user?.name ? user.name.charAt(0).toUpperCase() : <User className="h-3.5 w-3.5" />
                        ) : (
                          <Bot className="h-4 w-4" />
                        )}
                      </div>

                      {/* Bubble */}
                      <div className={`flex flex-col max-w-[82%] sm:max-w-[78%] ${isUser ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`rounded-2xl p-3 shadow-xs ${
                            isUser
                              ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white rounded-tr-xs'
                              : 'bg-white dark:bg-[#200c10] border border-stone-200/80 dark:border-[#381015] text-stone-800 dark:text-[#decbaa] rounded-tl-xs shadow-xs'
                          }`}
                        >
                          {renderFormattedMessage(msg.content)}
                        </div>

                        {/* Metadata Footer */}
                        <div className="mt-1 flex items-center gap-1.5 px-1 text-[9px] text-stone-400 dark:text-stone-500">
                          <span>{msg.timestamp}</span>
                          {!isUser && msg.isAiPowered && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-bold">
                                <Sparkles className="h-2.5 w-2.5" />
                                Gemini AI
                              </span>
                            </>
                          )}
                          {isUser && <Check className="h-2.5 w-2.5 text-stone-400" />}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Loading typing bubble */}
                {isLoading && (
                  <div className="flex items-start gap-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-red-600 to-rose-600 text-white">
                      <Bot className="h-4 w-4" />
                    </div>
                    <div className="rounded-2xl rounded-tl-xs bg-white dark:bg-[#200c10] border border-stone-200/80 dark:border-[#381015] px-3.5 py-2.5 shadow-xs flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-red-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="h-2 w-2 rounded-full bg-amber-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="h-2 w-2 rounded-full bg-rose-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                      <span className="text-[10px] font-bold text-stone-400 dark:text-stone-500 ml-1">Mengetik jawaban...</span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Questions Suggestions */}
              {config?.suggestedQuestions && config.suggestedQuestions.length > 0 && (
                <div className="border-t border-stone-100 bg-stone-50/70 p-2.5 dark:border-[#381015] dark:bg-[#1a0a0d] shrink-0">
                  <div className="flex items-center gap-1 mb-1.5 px-1 text-[10px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
                    <HelpCircle className="h-3 w-3 text-amber-500" />
                    <span>Pertanyaan Populer:</span>
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {config.suggestedQuestions.map((q, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSendMessage(q)}
                        disabled={isLoading}
                        className="rounded-xl border border-amber-200/70 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 shadow-2xs hover:border-amber-400 hover:bg-amber-50 dark:border-amber-900/50 dark:bg-[#220d11] dark:text-[#decbaa] dark:hover:bg-[#2d1218] transition whitespace-nowrap active:scale-95 disabled:opacity-50 cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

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
                    onKeyDown={handleKeyDown}
                    placeholder="Tulis pertanyaan seputar RamaiKan..."
                    disabled={isLoading}
                    className="flex-1 rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-red-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500/20 dark:border-[#381015] dark:bg-[#200c10] dark:text-[#fff8eb] dark:placeholder:text-stone-500 dark:focus:bg-[#260e13]"
                  />
                  <button
                    type="submit"
                    disabled={!inputValue.trim() || isLoading}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md shadow-red-500/20 hover:from-red-700 hover:to-rose-700 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer"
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

export default RamaiKanChatbot;
