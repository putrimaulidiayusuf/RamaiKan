import { useState } from 'react';
import { useValidateGateTicket, useSyncOfflineLogs } from '../../hooks/useCashless';
import cashlessService from '../../api/cashlessService';
import {
  QrCode, Wifi, WifiOff, Download, Upload,
  CheckCircle2, XCircle, AlertTriangle, Loader2, ArrowRight
} from 'lucide-react';
import type { GateValidationResult } from '../../types';

export const GateDashboardPage = () => {
  const [isOnline, setIsOnline] = useState(true);
  const [ticketInput, setTicketInput] = useState('');
  const [gateId, setGateId] = useState('gate-main-01');
  const [gateAccessCode, setGateAccessCode] = useState('GATE-VIP-01');
  const [gateLocation] = useState('Lobby Barat Ground Floor (VIP Entrance)');
  const [deviceId, setDeviceId] = useState('device-scanner-01');
  const [eventId, setEventId] = useState('ev-001');

  const [validationResult, setValidationResult] = useState<GateValidationResult | null>(null);
  const [lastValidatedCode, setLastValidatedCode] = useState('');

  // Offline whitelist state
  const [whitelistDownloaded, setWhitelistDownloaded] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState('');

  // Sync result state
  const [syncResult, setSyncResult] = useState<{ syncedCount: number; duplicateCount: number; failedCount: number } | null>(null);

  const [scanStats, setScanStats] = useState({
    totalScanned: 0,
    valid: 0,
    alreadyUsed: 0,
    invalid: 0,
  });

  const validateTicketMutation = useValidateGateTicket();
  const syncLogsMutation = useSyncOfflineLogs();

  const handleValidateOnline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketInput.trim()) return;

    setLastValidatedCode(ticketInput.trim());

    validateTicketMutation.mutate(
      {
        ticketCode: ticketInput.trim(),
        gateId,
        deviceId,
      },
      {
        onSuccess: (result) => {
          setValidationResult(result);
          setTicketInput('');
          setScanStats((prev) => ({
            ...prev,
            totalScanned: prev.totalScanned + 1,
            valid: prev.valid + 1,
          }));
        },
        onError: (err: any) => {
          const errCode = err?.response?.data?.error?.code;
          const errMsg = err?.response?.data?.error?.message || err.message;

          if (errCode === 'TICKET_ALREADY_USED') {
            setValidationResult({
              status: 'ALREADY_USED',
              message: errMsg || 'Tiket sudah pernah digunakan sebelumnya!',
            });
            setScanStats((prev) => ({
              ...prev,
              totalScanned: prev.totalScanned + 1,
              alreadyUsed: prev.alreadyUsed + 1,
            }));
          } else {
            setValidationResult({
              status: 'INVALID',
              message: errMsg || 'Kode QR / Tiket tidak valid.',
            });
            setScanStats((prev) => ({
              ...prev,
              totalScanned: prev.totalScanned + 1,
              invalid: prev.invalid + 1,
            }));
          }
          setTicketInput('');
        },
      }
    );
  };

  const handleDownloadWhitelist = async () => {
    try {
      setIsDownloading(true);
      setDownloadMsg('');
      await cashlessService.downloadWhitelist(deviceId, eventId);
      setWhitelistDownloaded(true);
      setDownloadMsg('Paket Whitelist berhasil diunduh ke memori lokal scanner.');
    } catch (err: any) {
      setDownloadMsg(`Gagal mengunduh whitelist: ${err?.message || 'Error'}`);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSyncOfflineLogs = () => {
    // Simulated offline log sync payload
    syncLogsMutation.mutate(
      {
        deviceId,
        logs: [
          {
            ticketCode: lastValidatedCode || 'TKT-OFFLINE-001',
            validatedAt: new Date().toISOString(),
            gateId,
            deviceId,
          },
        ],
      },
      {
        onSuccess: (res) => {
          setSyncResult(res);
        },
      }
    );
  };

  return (
    <div className="space-y-8">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Portal Gate Access Control</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Scanner QR Tiket Real-Time (Online/Offline TOTP) & Manager Whitelist Device.
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="flex items-center space-x-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setIsOnline(true)}
            className={`flex items-center space-x-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
              isOnline
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Wifi className="h-3.5 w-3.5" />
            <span>Online Server Mode</span>
          </button>

          <button
            type="button"
            onClick={() => setIsOnline(false)}
            className={`flex items-center space-x-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
              !isOnline
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <WifiOff className="h-3.5 w-3.5" />
            <span>Offline Sync Mode</span>
          </button>
        </div>
      </div>

      {/* Live Session Scanner Metric Cards */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Dipindai</span>
          <div className="text-2xl font-black text-slate-900 dark:text-white">{scanStats.totalScanned}</div>
          <p className="text-[10px] text-slate-400">Sesi operasional gate</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/30 space-y-1">
          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">Akses Lolos (Valid)</span>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{scanStats.valid}</div>
          <p className="text-[10px] text-emerald-600/70 dark:text-emerald-400/70">Pengunjung masuk arena</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900/40 dark:bg-amber-950/30 space-y-1">
          <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider">Pernah Dipakai (Replay)</span>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{scanStats.alreadyUsed}</div>
          <p className="text-[10px] text-amber-600/70 dark:text-amber-400/70">Duplikat dicegah</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-900/40 dark:bg-rose-950/30 space-y-1">
          <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider">Ditolak (Invalid)</span>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400">{scanStats.invalid}</div>
          <p className="text-[10px] text-rose-600/70 dark:text-rose-400/70">Kode tidak sah</p>
        </div>
      </div>

      {/* Main Validation Scanner Area */}
      {isOnline ? (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Scanner Input Panel (3 cols) */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-3 space-y-6">
            <div className="flex items-center space-x-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                <QrCode className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Scanner Pemindaian Kode Tiket</h3>
                <p className="text-xs text-slate-500">Scan QR Code pengunjung atau input kode tiket manual</p>
              </div>
            </div>

            <form onSubmit={handleValidateOnline} className="space-y-4">
              <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-3 text-xs space-y-1 dark:border-indigo-500/30">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-950 dark:text-indigo-200">
                    🚪 Pintu Gate Aktif: <span className="font-mono text-indigo-600 dark:text-indigo-400">{gateAccessCode}</span>
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    STRICT AUDIT ON
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Lokasi Pos: {gateLocation} · Setiap scan mencatat waktu presisi & identitas staff scanner.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Gate ID</label>
                  <input
                    type="text"
                    value={gateId}
                    onChange={(e) => setGateId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs font-mono text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Kode Akses Gate</label>
                  <input
                    type="text"
                    value={gateAccessCode}
                    onChange={(e) => setGateAccessCode(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs font-mono font-bold text-red-600 dark:border-slate-800 dark:bg-slate-900 dark:text-red-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Device ID</label>
                  <input
                    type="text"
                    value={deviceId}
                    onChange={(e) => setDeviceId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs font-mono text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Kode Tiket / Dynamic QR Token</label>
                <div className="relative mt-1">
                  <input
                    type="text"
                    placeholder="Scan atau ketik kode tiket (cth: TKT-12345)..."
                    value={ticketInput}
                    onChange={(e) => setTicketInput(e.target.value)}
                    autoFocus
                    className="w-full rounded-2xl border-2 border-indigo-200 bg-slate-50 py-3.5 pl-4 pr-12 text-sm font-mono font-bold text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-indigo-900/50 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={validateTicketMutation.isPending || !ticketInput.trim()}
                    className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white transition-all hover:bg-indigo-700 disabled:opacity-40"
                  >
                    {validateTicketMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowRight className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setTicketInput('TKT-TEST-VALID-001')}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                >
                  + Sample Code Valid
                </button>
                <button
                  type="button"
                  onClick={() => setTicketInput('TKT-USED-002')}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                >
                  + Sample Code Used
                </button>
              </div>
            </form>
          </div>

          {/* Validation Result Display Panel (2 cols) */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2 flex flex-col justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white border-b border-slate-100 pb-3 dark:border-slate-800">
              Hasil Pemindaian Access Control
            </h3>

            {!validationResult ? (
              <div className="my-auto py-12 text-center text-slate-400 dark:text-slate-600 space-y-2">
                <QrCode className="mx-auto h-12 w-12 opacity-40" />
                <p className="text-xs">Menunggu pemindaian tiket...</p>
              </div>
            ) : (
              <div className="my-auto space-y-4">
                {validationResult.status === 'VALID' && (
                  <div className="rounded-2xl bg-emerald-50 p-6 text-center dark:bg-emerald-950/50 space-y-3">
                    <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-600 dark:text-emerald-400 animate-bounce" />
                    <div>
                      <span className="inline-block rounded-full bg-emerald-600 px-3 py-1 text-xs font-black text-white">
                        ACCESS GRANTED (VALID)
                      </span>
                      <h4 className="mt-2 text-xl font-bold text-emerald-900 dark:text-emerald-100">
                        {validationResult.holderName || 'Pengunjung A'}
                      </h4>
                      <p className="text-xs text-emerald-700 dark:text-emerald-300">{validationResult.eventTitle || 'Event Utama'}</p>
                    </div>
                  </div>
                )}

                {validationResult.status === 'ALREADY_USED' && (
                  <div className="rounded-2xl bg-amber-50 p-6 text-center dark:bg-amber-950/50 space-y-3">
                    <AlertTriangle className="mx-auto h-16 w-16 text-amber-600 dark:text-amber-400" />
                    <div>
                      <span className="inline-block rounded-full bg-amber-600 px-3 py-1 text-xs font-black text-white">
                        ALREADY USED (PERNAH SCAN)
                      </span>
                      <h4 className="mt-2 text-sm font-bold text-amber-900 dark:text-amber-100">
                        {validationResult.message || 'Tiket telah digunakan sebelumnya.'}
                      </h4>
                    </div>
                  </div>
                )}

                {validationResult.status === 'INVALID' && (
                  <div className="rounded-2xl bg-red-50 p-6 text-center dark:bg-red-950/50 space-y-3">
                    <XCircle className="mx-auto h-16 w-16 text-red-600 dark:text-red-400" />
                    <div>
                      <span className="inline-block rounded-full bg-red-600 px-3 py-1 text-xs font-black text-white">
                        ACCESS DENIED (INVALID)
                      </span>
                      <h4 className="mt-2 text-sm font-bold text-red-900 dark:text-red-100">
                        {validationResult.message || 'Kode QR tidak dikenali.'}
                      </h4>
                    </div>
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500 font-mono space-y-1 dark:bg-slate-800">
                  <div className="flex justify-between">
                    <span>Last Code:</span>
                    <span>{lastValidatedCode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Gate/Device:</span>
                    <span>{gateId} / {deviceId}</span>
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={() => setValidationResult(null)}
              className="w-full rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            >
              Reset Status Scanner
            </button>
          </div>
        </div>
      ) : (
        /* Offline Whitelist & Sync Panel */
        <div className="grid gap-6 md:grid-cols-2">
          {/* Download Whitelist Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="flex items-center space-x-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
                <Download className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Unduh Whitelist Offline</h3>
                <p className="text-xs text-slate-500">Unduh paket data otorisasi ke perangkat scanner</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Event ID Target</label>
                <input
                  type="text"
                  value={eventId}
                  onChange={(e) => setEventId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Device Hardware ID</label>
                <input
                  type="text"
                  value={deviceId}
                  onChange={(e) => setDeviceId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            {downloadMsg && (
              <div className={`rounded-xl p-3 text-xs ${whitelistDownloaded ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-red-50 text-red-600'}`}>
                {downloadMsg}
              </div>
            )}

            <button
              onClick={handleDownloadWhitelist}
              disabled={isDownloading}
              className="flex w-full items-center justify-center space-x-2 rounded-xl bg-amber-600 py-3 text-sm font-bold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              <span>{isDownloading ? 'Mengunduh Package...' : 'Unduh Whitelist Offline Package'}</span>
            </button>
          </div>

          {/* Sync Offline Logs Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="flex items-center space-x-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Upload & Sync Log Offline</h3>
                <p className="text-xs text-slate-500">Kirim rekaman validasi offline lokal ke server pusat</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Mekanisme sync menjamin perlindungan replay (Replay Protection) sehingga tiket offline tidak dapat dipindai dua kali di gate yang berbeda.
            </p>

            {syncResult && (
              <div className="rounded-2xl bg-indigo-50 p-4 dark:bg-indigo-950/40 text-xs space-y-2">
                <div className="flex justify-between">
                  <span>Log Tersinkronisasi:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{syncResult.syncedCount}</span>
                </div>
                <div className="flex justify-between">
                  <span>Duplikat (Replay Prevented):</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">{syncResult.duplicateCount}</span>
                </div>
                <div className="flex justify-between">
                  <span>Gagal Validasi:</span>
                  <span className="font-bold text-red-600 dark:text-red-400">{syncResult.failedCount}</span>
                </div>
              </div>
            )}

            <button
              onClick={handleSyncOfflineLogs}
              disabled={syncLogsMutation.isPending}
              className="flex w-full items-center justify-center space-x-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {syncLogsMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              <span>{syncLogsMutation.isPending ? 'Mengunggah Log...' : 'Upload & Reconcile Sync Log'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default GateDashboardPage;
