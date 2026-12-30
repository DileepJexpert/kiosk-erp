import { z } from "zod";
import { createTRPCRouter, operatorProcedure } from "../trpc";
import { TRPCError } from "@trpc/server";

export const stockTransferRouter = createTRPCRouter({
  createRequest: operatorProcedure
    .input(
      z.object({
        targetKioskId: z.string(), // Kiosk requesting/receiving the stock
        sourceKioskId: z.string(), // Kiosk providing the stock
        itemId: z.string(),
        quantity: z.number().positive(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (input.targetKioskId === input.sourceKioskId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Source and target kiosk cannot be the same",
        });
      }

      // Generate a unique 6-character code
      const randomPart = Math.floor(1000 + Math.random() * 9000);
      const transferCode = `TRF-${randomPart}`;

      return ctx.db.stockTransfer.create({
        data: {
          transferCode,
          targetKioskId: input.targetKioskId,
          sourceKioskId: input.sourceKioskId,
          itemId: input.itemId,
          quantity: input.quantity,
          status: "PENDING",
        },
        include: {
          item: true,
          sourceKiosk: true,
          targetKiosk: true,
        },
      });
    }),

  listKioskTransfers: operatorProcedure
    .input(z.object({ kioskId: z.string() }))
    .query(async ({ ctx, input }) => {
      const incoming = await ctx.db.stockTransfer.findMany({
        where: { targetKioskId: input.kioskId },
        include: { item: true, sourceKiosk: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      });

      const outgoing = await ctx.db.stockTransfer.findMany({
        where: { sourceKioskId: input.kioskId },
        include: { item: true, targetKiosk: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      });

      return {
        incoming, // Requested by this kiosk
        outgoing, // Requested FROM this kiosk
      };
    }),

  acceptTransfer: operatorProcedure
    .input(z.object({ transferCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const transfer = await ctx.db.stockTransfer.findUnique({
        where: { transferCode: input.transferCode.trim().toUpperCase() },
        include: { item: true, sourceKiosk: true, targetKiosk: true },
      });

      if (!transfer) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Transfer code not found",
        });
      }

      if (transfer.status !== "PENDING") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Transfer is already ${transfer.status}`,
        });
      }

      // Ensure an operator can only approve outgoing handoffs from their own assigned kiosk
      const role = (ctx.session.user as any).role;
      if (role === "OPERATOR" && transfer.sourceKiosk.operatorId !== ctx.session.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: `Only the sending kiosk (${transfer.sourceKiosk.name}) operator or a manager can approve this handoff`,
        });
      }

      const qtyInt = Math.max(1, Math.round(transfer.quantity));
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      return ctx.db.$transaction(async (tx) => {
        const updatedTransfer = await tx.stockTransfer.update({
          where: { id: transfer.id },
          data: {
            status: "ACCEPTED",
            completedAt: new Date(),
          },
          include: {
            item: true,
            sourceKiosk: true,
            targetKiosk: true,
          },
        });

        // Adjust active today dispatches if they exist so reconciliation stays accurate
        const [sourceDispatch, targetDispatch] = await Promise.all([
          tx.dispatch.findFirst({
            where: {
              kioskId: transfer.sourceKioskId,
              date: today,
              status: { in: ["PENDING", "CONFIRMED"] },
            },
          }),
          tx.dispatch.findFirst({
            where: {
              kioskId: transfer.targetKioskId,
              date: today,
              status: { in: ["PENDING", "CONFIRMED"] },
            },
          }),
        ]);

        if (sourceDispatch) {
          const srcItem = await tx.dispatchItem.findUnique({
            where: {
              dispatchId_itemId: { dispatchId: sourceDispatch.id, itemId: transfer.itemId },
            },
          });
          if (srcItem) {
            await tx.dispatchItem.update({
              where: { id: srcItem.id },
              data: { quantity: Math.max(0, srcItem.quantity - qtyInt) },
            });
          }
        }

        if (targetDispatch) {
          await tx.dispatchItem.upsert({
            where: {
              dispatchId_itemId: { dispatchId: targetDispatch.id, itemId: transfer.itemId },
            },
            create: {
              dispatchId: targetDispatch.id,
              itemId: transfer.itemId,
              quantity: qtyInt,
            },
            update: {
              quantity: { increment: qtyInt },
            },
          });
        }

        // Record audit trail alert for management visibility
        await tx.alert.create({
          data: {
            type: "STOCK_TRANSFER",
            severity: "LOW",
            title: `Emergency Transfer ${transfer.transferCode}`,
            message: `Transferred ${transfer.quantity} ${transfer.item.unit} of ${transfer.item.name} from ${transfer.sourceKiosk.name} to ${transfer.targetKiosk.name}`,
            kioskId: transfer.targetKioskId,
            data: {
              transferCode: transfer.transferCode,
              sourceKioskId: transfer.sourceKioskId,
              targetKioskId: transfer.targetKioskId,
              itemId: transfer.itemId,
              quantity: transfer.quantity,
            },
          },
        });

        return updatedTransfer;
      });
    }),

  rejectTransfer: operatorProcedure
    .input(z.object({ transferCode: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const transfer = await ctx.db.stockTransfer.findUnique({
        where: { transferCode: input.transferCode.trim().toUpperCase() },
        include: { sourceKiosk: true, targetKiosk: true },
      });

      if (!transfer) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Transfer code not found",
        });
      }

      if (transfer.status !== "PENDING") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Transfer is already ${transfer.status}`,
        });
      }

      return ctx.db.stockTransfer.update({
        where: { id: transfer.id },
        data: {
          status: "REJECTED",
        },
      });
    }),
});
