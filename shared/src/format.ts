const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const p2 = (n: number) => String(n).padStart(2, '0');

export const fmtTime = (iso: string) => {
	const d = new Date(iso);
	return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
export const fmtTimeSec = (iso: string) => {
	const d = new Date(iso);
	return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
};
export const fmtDate = (iso: string) => {
	const d = new Date(iso);
	return `${p2(d.getDate())} ${BULAN[d.getMonth()]}`;
};
export const fmtDateLong = (iso: string) => {
	const d = new Date(iso);
	return `${d.getDate()} ${BULAN_PANJANG[d.getMonth()]} ${d.getFullYear()}`;
};
export const fmtMonth = (iso: string) => {
	const d = new Date(iso);
	return `${BULAN_PANJANG[d.getMonth()]} ${d.getFullYear()}`;
};
export const fmtRupiah = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID');
export const fmtNum = (n: number) => Math.round(n).toLocaleString('id-ID');
export const fmtPct = (x: number) => `${Math.round(x * 100)}%`;
export const fmtMMSS = (sec: number) => `${Math.floor(sec / 60)}:${p2(Math.floor(sec % 60))}`;
export const fmtAgo = (iso: string, nowIso: string) => {
	const m = Math.round((new Date(nowIso).getTime() - new Date(iso).getTime()) / 60000);
	if (m < 1) return 'baru saja';
	if (m < 60) return `${m} mnt lalu`;
	const h = Math.floor(m / 60);
	if (h < 24) return `${h} jam lalu`;
	return `${Math.floor(h / 24)} hari lalu`;
};
export const plateLabel = (p: string | null) => p ?? 'Plat tidak terbaca';
