/**
 * สคริปต์ย้ายคะแนนที่ตัด จาก "ข้อความในหมายเหตุ" ไปยังฟิลด์จริง deductScorePoints
 *
 * เหตุผล: ก่อนหน้านี้ยังไม่มีฟิลด์ deductScorePoints คะแนนที่กรอกจึงถูกเก็บเป็น
 * ข้อความ "ตัดคะแนน N คะแนน" ปนอยู่ใน measureNotes เรคคอร์ดเก่าจึงไม่แสดงตัวเลข
 * ในหน้า "ผลการพิจารณา" และใน PDF
 *
 * สคริปต์นี้จะ:
 *   1. หาเรคคอร์ดที่เลือก "deduct_score" แต่ deductScorePoints ยังว่าง
 *   2. ดึงตัวเลขจากข้อความ "ตัดคะแนน N คะแนน" ใน measureNotes
 *   3. เติมตัวเลขนั้นลงฟิลด์ deductScorePoints
 *   4. ลบบรรทัด "ตัดคะแนน N คะแนน" ออกจาก measureNotes (กันข้อมูลซ้ำกับฟิลด์ใหม่)
 *
 * รันด้วย:
 *   npx tsx scripts/backfill-deduct-score-points.ts             ← ดูก่อน (dry-run ไม่แก้)
 *   npx tsx scripts/backfill-deduct-score-points.ts --confirm   ← เขียนลงฐานข้อมูลจริง
 */

import { expand } from "dotenv-expand"
import { config } from "dotenv"
expand(config({ path: ".env.local", override: false }))
expand(config({ path: ".env", override: false }))

import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../lib/generated/prisma/client"

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

// รูปแบบข้อความที่โค้ดเก่าสร้างไว้: `ตัดคะแนน ${points} คะแนน`
// ใช้จับเฉพาะบรรทัดที่ตรงรูปแบบนี้เท่านั้น เพื่อไม่ไปแตะข้อความที่ครูพิมพ์เอง
const DEDUCT_LINE = /^\s*ตัดคะแนน\s+(\d+)\s+คะแนน\s*$/

/** ลบบรรทัด "ตัดคะแนน N คะแนน" ที่ระบบเก่าใส่ไว้ออก เหลือไว้แต่หมายเหตุที่ครูพิมพ์เอง */
function stripDeductLine(notes: string | null): string | null {
  if (!notes) return null
  const kept = notes
    .split(/\r?\n/)
    .filter((line) => !DEDUCT_LINE.test(line))
    .join("\n")
    .trim()
  return kept || null
}

async function main() {
  // ดึงเฉพาะเรคคอร์ดที่ยังไม่มีคะแนนในฟิลด์จริง และเลือกมาตรการตัดคะแนนไว้
  const candidates = await prisma.statementRecord.findMany({
    where: {
      deductScorePoints: null,
      resultMeasures: { has: "deduct_score" },
    },
    select: { id: true, measureNotes: true },
    orderBy: { id: "asc" },
  })

  console.log("╔══════════════════════════════════════════╗")
  console.log("║  backfill-deduct-score-points             ║")
  console.log("╚══════════════════════════════════════════╝")
  console.log(`  เรคคอร์ดที่เลือก "ตัดคะแนน" แต่ฟิลด์คะแนนยังว่าง : ${candidates.length} รายการ`)
  console.log("")

  // หาตัวเลขจากหมายเหตุของแต่ละรายการ
  const updates: { id: number; points: number; notesBefore: string | null; notesAfter: string | null }[] = []
  const skipped: number[] = []

  for (const r of candidates) {
    const match = r.measureNotes?.split(/\r?\n/).map((l) => l.match(DEDUCT_LINE)).find(Boolean)
    if (!match) {
      skipped.push(r.id)
      continue
    }
    updates.push({
      id: r.id,
      points: Number(match[1]),
      notesBefore: r.measureNotes,
      notesAfter: stripDeductLine(r.measureNotes),
    })
  }

  if (updates.length > 0) {
    console.log(`  จะเติมคะแนนได้ ${updates.length} รายการ:`)
    for (const u of updates) {
      console.log(`    • #${u.id}  ตัด ${u.points} คะแนน`)
      console.log(`        หมายเหตุเดิม : ${JSON.stringify(u.notesBefore)}`)
      console.log(`        หมายเหตุใหม่ : ${JSON.stringify(u.notesAfter)}`)
    }
    console.log("")
  }

  if (skipped.length > 0) {
    console.log(`  ข้าม ${skipped.length} รายการ (เลือกตัดคะแนนไว้ แต่หาเลขในหมายเหตุไม่เจอ — ต้องกรอกเองที่หน้าแก้ไข):`)
    console.log(`    ${skipped.map((id) => "#" + id).join(", ")}`)
    console.log("")
  }

  if (updates.length === 0) {
    console.log("✓ ไม่มีรายการที่ backfill ได้ — ไม่ต้องทำอะไร")
    return
  }

  const confirmed = process.argv.includes("--confirm")
  if (!confirmed) {
    console.log("⚠️  นี่คือ dry-run (ยังไม่เขียนลงฐานข้อมูล)")
    console.log("   หากตรวจสอบแล้วถูกต้อง ให้รันพร้อม flag --confirm:")
    console.log("   npx tsx scripts/backfill-deduct-score-points.ts --confirm")
    return
  }

  console.log("กำลังเขียนลงฐานข้อมูล...")
  for (const u of updates) {
    await prisma.statementRecord.update({
      where: { id: u.id },
      data: { deductScorePoints: u.points, measureNotes: u.notesAfter },
    })
    console.log(`  ✓ #${u.id} → ${u.points} คะแนน`)
  }

  console.log("")
  console.log(`✓ เสร็จสิ้น — อัปเดต ${updates.length} รายการ`)
}

main()
  .catch((e) => {
    console.error("เกิดข้อผิดพลาด:", e.message ?? e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
