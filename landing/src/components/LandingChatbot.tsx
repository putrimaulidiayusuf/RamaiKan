'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Bot, X, Send, Sparkles, HelpCircle,
  RefreshCw, ChevronDown, Check, ExternalLink,
} from 'lucide-react';

interface MessageItem {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  isAiPowered?: boolean;
}

export const LandingChatbot: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [whatsAppNumber, setWhatsAppNumber] = useState<string>('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestedQuestions = [
    'Apa itu platform RamaiKan?',
    'Bagaimana cara membeli tiket event?',
    'Apa saja 5 kategori event resmi?',
    'Bagaimana sistem scanner gerbang & kasir POS?',
    'Bagaimana cara menghubungi CS WhatsApp?',
  ];

  const defaultGreeting =
    'Halo! Selamat datang di RamaiKan. Saya Asisten AI RamaiKan. Ada yang bisa saya bantu seputar fitur platform, tiket, kemitraan event, atau layanan kami?';

  // Load initial greeting and config
  useEffect(() => {
    const envWA = process.env.NEXT_PUBLIC_WHATSAPP_CS_NUMBER || '';
    setWhatsAppNumber(envWA);

    // Try fetching config from backend API
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';
    fetch(`${apiUrl}/chatbot/config`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.data?.whatsAppNumber) {
          setWhatsAppNumber(data.data.whatsAppNumber);
        }
      })
      .catch(() => {});

    setMessages([
      {
        id: 'welcome-1',
        role: 'model',
        content: defaultGreeting,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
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

      const botMsg: MessageItem = {
        id: `bot-${Date.now()}`,
        role: 'model',
        content: botReply,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        isAiPowered: isAi,
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch {
      // Local fallback for offline/network error
      const botMsg: MessageItem = {
        id: `bot-${Date.now()}`,
        role: 'model',
        content: `Terima kasih atas pertanyaannya! RamaiKan adalah ekosistem all-in-one pengelolaan event: Tiket Digital Resmi Midtrans, Denah Kursi Interaktif, Scanner Pintu Masuk, dan Kasir POS Tenant F&B.\n\nUntuk respon langsung dari tim bantuan kami, silakan klik tombol **'Chat CS WhatsApp'** di atas.`,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        isAiPowered: false,
      };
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
      {/* Floating Action Button */}
      {!isOpen && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 group">
          <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-stone-900 dark:bg-[#200c10] px-3.5 py-1.5 text-xs font-bold text-white shadow-xl border border-amber-500/30">
            <Sparkles className="h-3 w-3 text-amber-400 animate-spin" style={{ animationDuration: '4s' }} />
            <span>Tanya AI & CS</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
              setIsMinimized(false);
            }}
            aria-label="Buka Chatbot RamaiKan"
            className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-2xl shadow-red-500/40 ring-4 ring-white/90 dark:ring-[#140709] transition-all duration-300 hover:scale-110 active:scale-95 cursor-pointer"
          >
            <Bot className="h-7 w-7 transition-transform group-hover:rotate-12" />
            <span className="absolute top-1 right-1 flex h-3.5 w-3.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#140709]" />
            </span>
          </button>
        </div>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div
          className={`fixed z-50 transition-all duration-300 ${
            isMinimized
              ? 'bottom-6 right-6 w-80'
              : 'bottom-4 right-2 left-2 sm:left-auto sm:right-6 sm:bottom-6 w-auto sm:w-[400px] h-[520px] sm:h-[580px] max-h-[85vh]'
          } flex flex-col rounded-3xl border border-amber-200/80 bg-[#fffdfa] shadow-2xl dark:border-amber-900/40 dark:bg-[#18090c] overflow-hidden backdrop-blur-xl`}
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-4 py-3.5 text-white shrink-0 shadow-md">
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
