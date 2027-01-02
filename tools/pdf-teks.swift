// Teks tiap halaman PDF, satu berkas per halaman (macOS, tanpa alat tambahan).
// Pemakaian: swift tools/pdf-teks.swift <jadwal.pdf> <awalan keluaran>   -> <awalan>1.txt, <awalan>2.txt, ...
import Foundation
import PDFKit

let a = CommandLine.arguments
guard a.count == 3, let d = PDFDocument(url: URL(fileURLWithPath: a[1])) else { fatalError("PDF tidak terbaca") }
for i in 0..<d.pageCount {
    try! (d.page(at: i)!.string ?? "").write(toFile: "\(a[2])\(i + 1).txt", atomically: true, encoding: .utf8)
}
