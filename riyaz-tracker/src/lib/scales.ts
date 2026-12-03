/* The academy's original tanpura recordings (public/tanpura), one per Sa, named by the file-to-scale
   mapping used on the academy website. Each file is a 45-second recording cut into a seamless loop with
   half a second of its own wrap-around on each side, so it loops cleanly from 0.5 s to 45.5 s. */
export type Scale = { id: string; file: string; label: string; western: string };

export const SCALES: Scale[] = [
  { id: "C", file: "/tanpura/C.mp3", label: "Safed 1", western: "C" },
  { id: "Csharp", file: "/tanpura/Csharp.mp3", label: "Kali 1", western: "C♯" },
  { id: "D", file: "/tanpura/D.mp3", label: "Safed 2", western: "D" },
  { id: "Dsharp", file: "/tanpura/Dsharp.mp3", label: "Kali 2", western: "D♯" },
  { id: "E", file: "/tanpura/E.mp3", label: "Safed 3", western: "E" },
  { id: "F", file: "/tanpura/F.mp3", label: "Safed 4", western: "F" },
  { id: "Fsharp", file: "/tanpura/Fsharp.mp3", label: "Kali 3", western: "F♯" },
  { id: "G", file: "/tanpura/G.mp3", label: "Safed 5", western: "G" },
  { id: "Gsharp", file: "/tanpura/Gsharp.mp3", label: "Kali 4", western: "G♯" },
  { id: "A", file: "/tanpura/A.mp3", label: "Safed 6", western: "A" },
  { id: "Asharp", file: "/tanpura/Asharp.mp3", label: "Kali 5", western: "A♯" },
  { id: "B", file: "/tanpura/B.mp3", label: "Safed 7", western: "B" },
];
export const LOOP_START = 0.5, LOOP_END = 45.5;

export const scaleById = (id: string | null | undefined) => SCALES.find((s) => s.id === id);
export const scaleName = (id: string | null | undefined) => { const s = scaleById(id); return s ? `${s.western} (${s.label})` : ""; };
