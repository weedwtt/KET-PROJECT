import { db } from "@/lib/db"
import { TeacherRole, GradeHeadLevel } from "@/lib/generated/prisma/client"
import { hashPassword } from "@/lib/password"
import { NextResponse } from "next/server"

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await db.user.findUnique({
    where: { id: Number(id) },
    include: {
      teacher: {
        include: {
          title: true,
          delegatedTo: {
            include: {
              delegate: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  title: { select: { name: true } },
                },
              },
            },
          },
        },
      },
    },
  })
  if (!user) return NextResponse.json({ error: "ไม่พบผู้ใช้" }, { status: 404 })
  const { passwordHash: _, ...safe } = user
  return NextResponse.json(safe)
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()

  const { username, password, teacherId, delegateTeacherIds, ...teacherData } = body

  const existingUser = await db.user.findUnique({ where: { id: Number(id) } })
  if (!existingUser) return NextResponse.json({ error: "ไม่พบผู้ใช้" }, { status: 404 })

  if (username && username !== existingUser.username) {
    const conflict = await db.user.findUnique({ where: { username } })
    if (conflict) return NextResponse.json({ error: "ชื่อผู้ใช้นี้ถูกใช้งานแล้ว" }, { status: 409 })
  }

  const userUpdate: Record<string, unknown> = {}
  if (username) userUpdate.username = username
  if (password) userUpdate.passwordHash = hashPassword(password)

  const prevSignatureUrl = existingUser.teacherId
    ? (await db.teacher.findUnique({ where: { id: existingUser.teacherId }, select: { signatureUrl: true } }))?.signatureUrl
    : null

  const role = teacherData.role ? (teacherData.role as TeacherRole) : null
  const isSingleActiveRole = role === "DIRECTOR" || role === "VICE_DIRECTOR"

  const [updatedUser] = await db.$transaction(async (tx) => {
    // ผอ./รองผอ. ใช้งานได้ทีละคน — คนใหม่ active คนเก่า role เดียวกัน (ที่ไม่ใช่ตัวเอง) inactive
    if (teacherId && isSingleActiveRole) {
      await tx.teacher.updateMany({
        where: { role, isActive: true, id: { not: Number(teacherId) } },
        data: { isActive: false },
      })
    }

    return Promise.all([
      tx.user.update({
        where: { id: Number(id) },
        data: userUpdate,
        include: { teacher: { include: { title: true } } },
      }),
      teacherId
        ? tx.teacher.update({
            where: { id: Number(teacherId) },
            data: {
              titleId: Number(teacherData.titleId),
              firstName: teacherData.firstName,
              lastName: teacherData.lastName,
              phone: teacherData.phone,
              role,
              isActive: isSingleActiveRole ? true : undefined,
              gradeHeadLevel: teacherData.gradeHeadLevel ? (teacherData.gradeHeadLevel as GradeHeadLevel) : null,
              signatureUrl: teacherData.signatureUrl || null,
              signatureUpdatedAt:
                teacherData.signatureUrl && teacherData.signatureUrl !== prevSignatureUrl ? new Date() : undefined,
              addressHouseNo: teacherData.addressHouseNo,
              addressMoo: teacherData.addressMoo || null,
              addressVillage: teacherData.addressVillage || null,
              addressRoad: teacherData.addressRoad || null,
              addressSoi: teacherData.addressSoi || null,
              addressSubDistrict: teacherData.addressSubDistrict,
              addressDistrict: teacherData.addressDistrict,
              addressProvince: teacherData.addressProvince,
              addressPostalCode: teacherData.addressPostalCode,
            },
          })
        : Promise.resolve(),
    ])
  })

  // Reconcile delegates (DIRECTOR / VICE_DIRECTOR only)
  if (teacherId && Array.isArray(delegateTeacherIds)) {
    const isDirectorOrVice = teacherData.role === "DIRECTOR" || teacherData.role === "VICE_DIRECTOR"
    await db.approvalDelegate.deleteMany({ where: { principalId: Number(teacherId) } })
    if (isDirectorOrVice && delegateTeacherIds.length > 0) {
      await db.approvalDelegate.createMany({
        data: (delegateTeacherIds as number[]).map((did) => ({
          principalId: Number(teacherId),
          delegateId: did,
        })),
        skipDuplicates: true,
      })
    }
  }

  const { passwordHash: _, ...safe } = updatedUser
  return NextResponse.json(safe)
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await db.user.findUnique({ where: { id: Number(id) } })
  if (!user) return NextResponse.json({ error: "ไม่พบผู้ใช้" }, { status: 404 })

  await db.$transaction(async (tx) => {
    await tx.user.delete({ where: { id: Number(id) } })
    if (user.teacherId) {
      await tx.teacher.delete({ where: { id: user.teacherId } })
    }
  })

  return new NextResponse(null, { status: 204 })
}
