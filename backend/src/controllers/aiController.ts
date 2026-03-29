import { Request, Response } from 'express';
import { prisma } from '../db';
import { logger } from '../utils/logger';
import { resolveBranch } from '../utils/branchResolver';

// ========================================
// GET /api/analytics/ai-insights
// AI (Google Gemini) yordamida savdo tahlili
// ========================================
export const getAiInsights = async (req: Request | any, res: Response): Promise<void> => {
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

    try {
        const { branch_id } = req.query;
        const days = 30;
        const fromDate = new Date();
        fromDate.setDate(fromDate.getDate() - days);

        const resolvedBranch = branch_id ? await resolveBranch(prisma, String(branch_id)) : null;
        if (branch_id && !resolvedBranch) {
            res.status(400).json({ status: 'error', message: 'Branch not found' });
            return;
        }

        const branchFilter = resolvedBranch ? { branch_id: resolvedBranch.id } : {};

        // Ma'lumotlarni bazadan yig'amiz
        const [
            revenueAgg,
            orderCount,
            refundCount,
            topProducts,
            lowStockItems,
            categoryStats
        ] = await Promise.all([
            prisma.order.aggregate({
                where: { ...branchFilter, status: 'COMPLETED', created_at: { gte: fromDate } },
                _sum: { total_amount: true },
                _avg: { total_amount: true }
            }),
            prisma.order.count({
                where: { ...branchFilter, status: 'COMPLETED', created_at: { gte: fromDate } }
            }),
            prisma.order.count({
                where: { ...branchFilter, status: 'RETURNED' }
            }),
            prisma.orderItem.groupBy({
                by: ['product_id'],
                where: { order: { ...branchFilter, status: 'COMPLETED', created_at: { gte: fromDate } } },
                _sum: { quantity: true, subtotal: true },
                orderBy: { _sum: { quantity: 'desc' } },
                take: 5
            }),
            prisma.inventory.findMany({
                where: {
                    ...(resolvedBranch ? { branch_id: resolvedBranch.id } : {}),
                    quantity: { lte: 5 },
                },
                include: { product: { select: { name: true, sku: true } } },
                take: 10
            }),
            prisma.orderItem.groupBy({
                by: ['product_id'],
                where: { order: { ...branchFilter, status: 'COMPLETED', created_at: { gte: fromDate } } },
                _sum: { subtotal: true },
                orderBy: { _sum: { subtotal: 'desc' } },
                take: 10
            })
        ]);

        // Top mahsulot nomlarini olish
        const productIds = topProducts.map((p: any) => p.product_id);
        const products = await prisma.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, name: true, sku: true }
        });

        const topProductNames = topProducts.map((p: any) => {
            const prod = products.find((pr) => pr.id === p.product_id);
            return `${prod?.name || 'Noma\'lum'} (${p._sum.quantity} dona, ${p._sum.subtotal?.toLocaleString()} UZS)`;
        });

        const lowStockNames = lowStockItems.map((item: any) =>
            `${item.product.name} — ${item.quantity} dona qolgan`
        );

        const totalRevenue = revenueAgg._sum.total_amount || 0;
        const avgOrder = revenueAgg._avg.total_amount || 0;
        const refundRate = orderCount > 0 ? ((refundCount / orderCount) * 100).toFixed(1) : '0';

        // Agar Gemini API kaliti bo'lsa, AI tahlil qilamiz
        if (GEMINI_API_KEY) {
            const prompt = `
Sen NextPOS savdo analitika assistentisan. Quyidagi so'nggi ${days} kunlik savdo ma'lumotlarini o'zbekcha tahlil qil va qisqa, amaliy tavsiyalar ber.

📊 STATISTIKA:
- Jami daromad: ${totalRevenue.toLocaleString()} UZS
- Buyurtmalar soni: ${orderCount} ta
- O'rtacha buyurtma: ${avgOrder.toFixed(0)} UZS
- Qaytarish darajasi: ${refundRate}%

🏆 ENG KO'P SOTILGANLAR:
${topProductNames.length > 0 ? topProductNames.join('\n') : 'Ma\'lumot yo\'q'}

⚠️ KAM QOLGAN MAHSULOTLAR:
${lowStockNames.length > 0 ? lowStockNames.join('\n') : 'Hammasi yetarli'}

Quyidagi formatta JSON javob ber (boshqa hech narsa qo'shma):
{
  "summary": "Qisqa umumiy tahlil (2-3 jumla)",
  "insights": [
    {"type": "success", "title": "...", "text": "..."},
    {"type": "warning", "title": "...", "text": "..."},
    {"type": "info", "title": "...", "text": "..."}
  ],
  "recommendations": ["tavsiya 1", "tavsiya 2", "tavsiya 3"]
}
`;

            const geminiResp = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: prompt }] }],
                        generationConfig: { temperature: 0.3, maxOutputTokens: 1024 }
                    })
                }
            );

            if (!geminiResp.ok) {
                throw new Error(`Gemini API xatosi: ${geminiResp.status}`);
            }

            const geminiData = await geminiResp.json();
            const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

            // JSON ni ajratib olamiz (kod bloki bo'lishi mumkin)
            const jsonMatch = rawText.match(/\{[\s\S]*\}/);
            const aiResult = jsonMatch ? JSON.parse(jsonMatch[0]) : {
                summary: 'AI tahlil vaqtincha mavjud emas.',
                insights: [],
                recommendations: []
            };

            res.json({
                status: 'success',
                ai_powered: true,
                data: {
                    stats: { totalRevenue, orderCount, avgOrder, refundRate },
                    topProducts: topProductNames,
                    lowStock: lowStockNames,
                    ...aiResult
                }
            });
        } else {
            // AI kaliti yo'q — oddiy tahlil
            const insights = [];

            if (Number(refundRate) > 5) {
                insights.push({
                    type: 'warning',
                    title: 'Yuqori qaytarish darajasi',
                    text: `Qaytarish ${refundRate}% — mahsulot sifatini tekshiring.`
                });
            }
            if (lowStockItems.length > 3) {
                insights.push({
                    type: 'warning',
                    title: 'Kam qoldiqli mahsulotlar',
                    text: `${lowStockItems.length} ta mahsulot zaxirasi tugayapti. Yetkazib beruvchiga buyurtma bering.`
                });
            }
            if (orderCount > 50) {
                insights.push({
                    type: 'success',
                    title: 'Kuchli savdo aktivligi',
                    text: `${days} kunda ${orderCount} ta buyurtma yaxshi ko'rsatkich!`
                });
            }
            if (insights.length === 0) {
                insights.push({
                    type: 'info',
                    title: 'Tizim normal',
                    text: 'Hozircha katta muammo yo\'q. Savdo faoliyati barqaror.'
                });
            }

            res.json({
                status: 'success',
                ai_powered: false,
                ai_note: 'AI tavsiyalar uchun GEMINI_API_KEY ni .env ga qo\'shing',
                data: {
                    stats: { totalRevenue, orderCount, avgOrder, refundRate },
                    topProducts: topProductNames,
                    lowStock: lowStockNames,
                    summary: `So'nggi ${days} kunda ${orderCount} ta buyurtma va ${totalRevenue.toLocaleString()} UZS daromad.`,
                    insights,
                    recommendations: [
                        lowStockItems.length > 0 ? `${lowStockItems[0].product.name} mahsulotini zaxiralang` : 'Zaxira holati normal',
                        'Eng ko\'p sotiluvchi mahsulotlar zaxirasini oshiring',
                        'Savdo pik soatlarida qo\'shimcha kassir tayinlang'
                    ]
                }
            });
        }
    } catch (error: any) {
        logger.error('ai/insights', 'AI insights failed', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({
            status: 'error',
            message: 'Failed to generate AI insights',
        });
    }
};

// ========================================
// GET /api/analytics/ai-forecast
// Mahsulotlar uchun AI-savdo bashorati
// ========================================
export const getAiForecast = async (req: Request | any, res: Response): Promise<void> => {
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

    try {
        const { branch_id } = req.query;
        // Oxirgi 3 oylik ma'lumotlar
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

        const resolvedBranch = branch_id ? await resolveBranch(prisma, String(branch_id)) : null;
        if (branch_id && !resolvedBranch) {
            res.status(400).json({ status: 'error', message: 'Branch not found' });
            return;
        }

        const branchFilter = resolvedBranch ? { branch_id: resolvedBranch.id } : {};

        // Mahsulotlar va ularning savdo tarixini olamiz
        const products = await prisma.product.findMany({
            select: { 
                id: true, 
                name: true, 
                sku: true,
                inventories: {
                    where: branchFilter,
                    select: { quantity: true }
                }
            }
        });

        const salesData = await prisma.orderItem.groupBy({
            by: ['product_id'],
            where: { 
                order: { ...branchFilter, status: 'COMPLETED', created_at: { gte: threeMonthsAgo } } 
            },
            _sum: { quantity: true },
        });

        // Oylik savdoni hisoblaymiz (soddalashtirilgan)
        const forecastMap: Record<string, any> = {};

        products.forEach(p => {
            const sale = salesData.find(s => s.product_id === p.id);
            const totalQty = sale?._sum.quantity || 0;
            const avgMonthly = Math.ceil(totalQty / 3);
            
            // Boshlang'ich (default) prognoz
            forecastMap[p.id] = {
                forecast: Math.ceil(avgMonthly * 1.1), // 10% o'sish taxmini
                reason: 'O\'rtacha savdo asosida',
                trend: 'stable'
            };
        });

        if (GEMINI_API_KEY && products.length > 0) {
            const dataForAi = products.slice(0, 15).map(p => {
                const sale = salesData.find(s => s.product_id === p.id);
                const stock = p.inventories.reduce((acc, inv) => acc + inv.quantity, 0);
                return {
                    name: p.name,
                    sku: p.sku,
                    stock: stock,
                    sold_last_3m: sale?._sum.quantity || 0
                };
            });

            const prompt = `
Keyingi oy uchun savdo prognozini (forecast) hisobla. Quyida so'nggi 3 oylik savdo ma'lumotlari berilgan:
${JSON.stringify(dataForAi)}

Quyidagi formatta qisqa JSON qaytar (faqat JSON):
[
  { "name": "Mahsulot nomi", "forecast": 25, "reason": "Mavsumiy o'sish kutilmoqda", "trend": "up" }
]
Trend: "up", "down", "stable" bo'lishi mumkin.
`;

            const geminiResp = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: prompt }] }],
                        generationConfig: { temperature: 0.1, response_mime_type: "application/json" }
                    })
                }
            );

            if (geminiResp.ok) {
                const geminiData = await geminiResp.json();
                let aiForecasts: any[] = [];
                try {
                    aiForecasts = JSON.parse(
                        geminiData.candidates?.[0]?.content?.parts?.[0]?.text || '[]'
                    );
                    if (!Array.isArray(aiForecasts)) aiForecasts = [];
                } catch (parseErr) {
                    logger.warn('ai/forecast', 'Failed to parse Gemini forecast JSON — using statistical fallback', {});
                    aiForecasts = [];
                }
                
                aiForecasts.forEach((af: any) => {
                    const prod = products.find(p => p.name === af.name || p.sku === af.name);
                    if (prod) {
                        forecastMap[prod.id] = {
                            forecast: af.forecast,
                            reason: af.reason,
                            trend: af.trend
                        };
                    }
                });
            }
        }

        res.json({
            status: 'success',
            ai_powered: !!GEMINI_API_KEY,
            forecasts: forecastMap
        });

    } catch (error: any) {
        logger.error('ai/forecast', 'AI forecast failed', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to generate AI forecast' });
    }
};

