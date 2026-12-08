export interface SourceReviewInput {
    file: string;
    sha256: string;
}
export interface SourceReviewFinding {
    file: string;
    rule: string;
    line: number;
    column: number;
    message: string;
    fix?: string;
}
export interface SourceReviewReceipt {
    version: 1;
    profile: 'frontend-source';
    ok: boolean;
    checked: SourceReviewInput[];
    findings: SourceReviewFinding[];
    omitted: number;
    coverage: string[];
}
/** Bounded, read-only consumer authoring checks, not typecheck or runtime acceptance. */
export function reviewSource(root: string, files: string[]): SourceReviewReceipt;
