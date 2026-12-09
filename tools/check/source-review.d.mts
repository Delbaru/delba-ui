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

/** Actual installed library source; caller binds its verified revision and host theme separately. */
export interface FrontendDesignContract {
    readonly components: readonly string[];
    readonly states: readonly string[];
    readonly spacingStepRpx: number;
    /** Observed library source values, not a finite list of allowed spacing. */
    readonly spacingValuesRpx: readonly number[];
}
export function readDesignContract(): Promise<FrontendDesignContract>;
