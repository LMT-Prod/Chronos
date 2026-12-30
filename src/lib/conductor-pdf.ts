import { jsPDF } from "jspdf";
import type { Episode } from "./types";
import { frenchDate } from "./dashboard-utils";

/** A4 editorial layout with repeating headers and paginated sequence cards. */
export async function createConductorPdf(episode: Episode, logo: string) {
  if (!episode.fcValidated)
    throw new Error("Le fil conducteur doit être validé.");
  const pdf = new jsPDF();
  const left = 18;
  const right = 192;
  const bottom = 274;
  const ink = "#20232D";
  const muted = "#697080";
  const accent = "#B82D52";
  let y = 47;
  pdf.setProperties({
    title: `Fil conducteur - ${episode.title}`,
    author: "LMT Media",
  });

  function font(size: number, bold = false, color = ink) {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(color);
  }
  function header() {
    pdf.setFillColor(accent);
    pdf.rect(0, 0, 210, 2, "F");
    pdf.addImage(logo, "PNG", left - 3, 10, 36, (36 * 499) / 1150);
    font(8, true, muted);
    pdf.text("CHRONOS / PRODUCTION", right, 19, { align: "right" });
    font(8, false, muted);
    pdf.text(`ÉPISODE ${episode.number ?? "—"}`, right, 25, { align: "right" });
    pdf.setDrawColor("#E4E5E9");
    pdf.line(left, 33, right, 33);
  }
  function newPage() {
    pdf.addPage();
    header();
    y = 45;
  }
  function paragraph(value: string, size = 10, bold = false, color = ink) {
    font(size, bold, color);
    const lines = pdf.splitTextToSize(value, right - left) as string[];
    const height = size * 0.3528 * 1.5;
    for (const line of lines) {
      if (y + height > bottom) newPage();
      font(size, bold, color);
      pdf.text(line, left, y);
      y += height;
    }
    y += 3;
  }
  header();
  font(9, true, accent);
  pdf.text("FIL CONDUCTEUR", left, y);
  y += 12;
  paragraph(episode.title, 25, true);
  y += 3;

  // A restrained information strip keeps the recording details easy to scan.
  if (y + 26 > bottom) newPage();
  pdf.setFillColor("#F5F5F7");
  pdf.roundedRect(left, y, 174, 25, 2, 2, "F");
  const columns = [
    [
      "ENREGISTREMENT",
      episode.date ? frenchDate(episode.date, "d MMMM yyyy") : "Date à définir",
    ],
    ["HORAIRE", episode.time || "À définir"],
    [
      "DURÉE TOTALE",
      `${episode.sequences.reduce((sum, sequence) => sum + (sequence.duration ?? 0), 0)} min`,
    ],
  ];
  columns.forEach(([label, value], index) => {
    const x = left + 6 + index * 58;
    font(7, true, muted);
    pdf.text(label, x, y + 8);
    font(10, true);
    pdf.text(value, x, y + 17);
  });
  y += 35;
  if (episode.description) {
    paragraph(episode.description, 10, false, muted);
    y += 5;
  }
  paragraph(
    `Validé par ${episode.fcValidatedBy || "un administrateur"}`,
    9,
    false,
    accent,
  );
  y += 7;
  if (y + 35 > bottom) newPage();
  font(9, true, muted);
  pdf.text("DÉROULÉ DE L’ÉMISSION", left, y);
  y += 9;

  const sequences = [...episode.sequences].sort((a, b) => a.order - b.order);
  if (!sequences.length) paragraph("Aucune séquence.", 10, false, muted);
  sequences.forEach((sequence, index) => {
    const number = String(index + 1).padStart(2, "0");
    const duration =
      sequence.duration === null ? "À définir" : `${sequence.duration} min`;
    font(12, true);
    const titleLines = pdf.splitTextToSize(sequence.title, 119) as string[];
    font(10);
    const noteLines = sequence.notes
      ? (pdf.splitTextToSize(sequence.notes, 154) as string[])
      : [];
    let titleOffset = 0;
    let noteOffset = 0;
    let continued = false;
    do {
      // Keep a short card together and reserve space for a title and notes.
      const remainingHeight =
        17 +
        (titleLines.length - titleOffset) * 6 +
        (noteLines.length - noteOffset) * 5;
      if (bottom - y < Math.min(remainingHeight, 42)) newPage();
      const top = y;
      const available = bottom - top;
      const titleCount = Math.min(
        titleLines.length - titleOffset,
        Math.max(1, Math.floor((available - 22) / 6)),
      );
      const titleHeight = titleCount * 6;
      const noteCount =
        titleOffset + titleCount === titleLines.length
          ? Math.min(
              noteLines.length - noteOffset,
              Math.max(0, Math.floor((available - 17 - titleHeight) / 5)),
            )
          : 0;
      const cardHeight = 17 + titleHeight + noteCount * 5;
      pdf.setFillColor("#F7F7F9");
      pdf.roundedRect(left, top, 174, cardHeight, 2, 2, "F");
      pdf.setFillColor(accent);
      pdf.rect(left, top + 4, 0.8, cardHeight - 8, "F");
      font(9, true, accent);
      pdf.text(`${number}${continued ? " / SUITE" : ""}`, left + 6, top + 8);
      font(9, true, muted);
      pdf.text(duration, right - 6, top + 8, { align: "right" });
      font(12, true);
      let lineY = top + 17;
      for (const line of titleLines.slice(
        titleOffset,
        titleOffset + titleCount,
      )) {
        pdf.text(line, left + 6, lineY);
        lineY += 6;
      }
      font(10, false, muted);
      for (const line of noteLines.slice(noteOffset, noteOffset + noteCount)) {
        pdf.text(line, left + 6, lineY);
        lineY += 5;
      }
      titleOffset += titleCount;
      noteOffset += noteCount;
      y = top + cardHeight + 5;
      continued = true;
      if (titleOffset < titleLines.length || noteOffset < noteLines.length)
        newPage();
    } while (titleOffset < titleLines.length || noteOffset < noteLines.length);
  });

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setDrawColor("#E4E5E9");
    pdf.line(left, 282, right, 282);
    font(8, false, muted);
    pdf.text("LMT MEDIA  /  Fil conducteur validé", left, 288);
    pdf.text(
      `${String(page).padStart(2, "0")} / ${String(pages).padStart(2, "0")}`,
      right,
      288,
      { align: "right" },
    );
  }
  return pdf;
}

export async function downloadConductorPdf(episode: Episode) {
  const response = await fetch("/branding/lmt-logo.png");
  if (!response.ok) throw new Error("Le logo LMT est indisponible.");
  const blob = await response.blob();
  const logo = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Impossible de lire le logo LMT."));
    reader.readAsDataURL(blob);
  });
  const pdf = await createConductorPdf(episode, logo);
  const title =
    episode.title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "emission";
  pdf.save(`fil-conducteur-${episode.number ?? "sans-numero"}-${title}.pdf`);
}
