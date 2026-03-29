export function isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

type PrismaLike = {
    branch: {
        findUnique: (args: any) => Promise<any>;
    };
};

export async function resolveBranch(tx: PrismaLike, branchIdOrCode: string): Promise<{ id: string; code: string | null } | null> {
    const raw = String(branchIdOrCode || '').trim();
    if (!raw) return null;

    if (isUuid(raw)) {
        const byId = await tx.branch.findUnique({ where: { id: raw }, select: { id: true, code: true } });
        return byId ? { id: byId.id, code: byId.code ?? null } : null;
    }

    const byCode = await tx.branch.findUnique({ where: { code: raw }, select: { id: true, code: true } });
    return byCode ? { id: byCode.id, code: byCode.code ?? null } : null;
}

export function apiBranchId(branch: { id: string; code: string | null } | null): string | null {
    if (!branch) return null;
    return branch.code || branch.id;
}

