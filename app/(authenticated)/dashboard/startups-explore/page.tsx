"use client";

import { useMemo, useState } from "react";
import { startupDocumentsData } from "@/app/actions/ai-actions/data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
	Building2,
	ChevronDown,
	ChevronUp,
	DollarSign,
	Globe2,
	MapPin,
	Search,
	ShieldCheck,
	Sparkles,
	Target,
	TriangleAlert,
	TrendingUp,
	Users,
} from "lucide-react";

type StartupDocument = {
	source_type: string;
	dataId: string;
	contentText: string;
	metadata: {
		title: string;
		category: string;
		domain: string;
		region: string;
		stage: string;
		confidence: string;
	};
	content: {
		overview: string;
		marketDynamics: string;
		executionNarrative: string;
		outcomeNarrative: string;
		keyTakeaway: string;
	};
	analysis: {
		outcome: "success" | "failed" | "mixed";
		outcomeLabel: string;
		summary: string;
		strengths: string[];
		weaknesses: string[];
		opportunities: string[];
		threats: string[];
		recommendations: string[];
		keyFactors: string[];
		scorecard: {
			marketAccess: number;
			regulatoryReadiness: number;
			trustAdoption: number;
			economicDurability: number;
			viabilityIndex: number;
		};
	};
};

const OUTCOME_FILTERS: Array<{ value: "all" | "success" | "failed" | "mixed"; label: string }> = [
	{ value: "all", label: "All Outcomes" },
	{ value: "success", label: "Scaled" },
	{ value: "failed", label: "Failed" },
	{ value: "mixed", label: "Mixed" },
];

const OUTCOME_BADGE_CLASS: Record<"success" | "failed" | "mixed", string> = {
	success: "bg-emerald-100 text-emerald-700 border border-emerald-200",
	failed: "bg-rose-100 text-rose-700 border border-rose-200",
	mixed: "bg-amber-100 text-amber-700 border border-amber-200",
};

const OUTCOME_TOP_BAR_CLASS: Record<"success" | "failed" | "mixed", string> = {
	success: "bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500",
	failed: "bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500",
	mixed: "bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500",
};

function AnalysisList({
	title,
	icon,
	items,
	tone,
}: {
	title: string;
	icon: React.ReactNode;
	items: string[];
	tone: "green" | "rose" | "blue" | "amber";
}) {
	const toneClass = {
		green: "bg-emerald-50 border-emerald-200",
		rose: "bg-rose-50 border-rose-200",
		blue: "bg-blue-50 border-blue-200",
		amber: "bg-amber-50 border-amber-200",
	}[tone];

	return (
		<div className={cn("rounded-xl border p-4", toneClass)}>
			<h4 className="text-sm font-semibold flex items-center gap-2 mb-3">
				{icon}
				{title}
			</h4>
			<ul className="space-y-2">
				{items.slice(0, 4).map((item) => (
					<li key={item} className="text-sm text-muted-foreground leading-relaxed flex gap-2">
						<span className="text-primary mt-0.5">•</span>
						<span>{item}</span>
					</li>
				))}
			</ul>
		</div>
	);
}

export default function StartupsExplorePage() {
	const [search, setSearch] = useState("");
	const [domainFilter, setDomainFilter] = useState("all");
	const [outcomeFilter, setOutcomeFilter] = useState<"all" | "success" | "failed" | "mixed">("all");
	const [expanded, setExpanded] = useState<Record<string, boolean>>({});

	const documents = startupDocumentsData as StartupDocument[];

	const domains = useMemo(() => {
		const uniqueDomains = Array.from(new Set(documents.map((doc) => doc.metadata.domain)));
		return ["all", ...uniqueDomains];
	}, [documents]);

	const filteredDocuments = useMemo(() => {
		const lowerSearch = search.trim().toLowerCase();

		return documents
			.filter((doc) => {
				const matchesDomain = domainFilter === "all" || doc.metadata.domain === domainFilter;
				const matchesOutcome = outcomeFilter === "all" || doc.analysis.outcome === outcomeFilter;

				const matchesSearch =
					lowerSearch.length === 0 ||
					doc.metadata.title.toLowerCase().includes(lowerSearch) ||
					doc.metadata.category.toLowerCase().includes(lowerSearch) ||
					doc.content.overview.toLowerCase().includes(lowerSearch) ||
					doc.analysis.summary.toLowerCase().includes(lowerSearch);

				return matchesDomain && matchesOutcome && matchesSearch;
			})
			.sort((a, b) => b.analysis.scorecard.viabilityIndex - a.analysis.scorecard.viabilityIndex);
	}, [documents, domainFilter, outcomeFilter, search]);

	const pageStats = useMemo(() => {
		const total = documents.length;
		const scaled = documents.filter((doc) => doc.analysis.outcome === "success").length;
		const failed = documents.filter((doc) => doc.analysis.outcome === "failed").length;
		const avgViability = Math.round(
			documents.reduce((acc, doc) => acc + doc.analysis.scorecard.viabilityIndex, 0) / Math.max(total, 1),
		);

		return { total, scaled, failed, avgViability };
	}, [documents]);

	const toggleExpanded = (dataId: string) => {
		setExpanded((prev) => ({ ...prev, [dataId]: !prev[dataId] }));
	};

	return (
		<div className="space-y-8 animate-fade-in">
			<section className="relative overflow-hidden rounded-3xl gradient-hero p-6 md:p-10 text-white shadow-card">
				<div className="absolute -top-12 -right-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
				<div className="absolute -bottom-20 -left-12 h-56 w-56 rounded-full bg-cyan-300/20 blur-3xl" />

				<div className="relative z-10 space-y-8">
					<div className="space-y-3 max-w-3xl">
						<Badge className="bg-white/20 text-white border-white/30 hover:bg-white/20">
							<Sparkles className="h-3.5 w-3.5 mr-1" />
							Startup Intelligence Library
						</Badge>
						<h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">
							Explore healthcare startup playbooks and failure patterns
						</h1>
						<p className="text-white/85 leading-relaxed text-sm md:text-base">
							Browse structured case cards with market dynamics, execution context, scorecards, and expandable SWOT-style analysis
							to guide stronger startup decisions.
						</p>
					</div>

					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
						<div className="rounded-2xl border border-white/20 bg-white/10 backdrop-blur-sm p-4">
							<p className="text-xs uppercase tracking-wide text-white/70">Total Documents</p>
							<p className="font-display text-3xl font-bold mt-1">{pageStats.total}</p>
						</div>
						<div className="rounded-2xl border border-white/20 bg-white/10 backdrop-blur-sm p-4">
							<p className="text-xs uppercase tracking-wide text-white/70">Scaled Cases</p>
							<p className="font-display text-3xl font-bold mt-1">{pageStats.scaled}</p>
						</div>
						<div className="rounded-2xl border border-white/20 bg-white/10 backdrop-blur-sm p-4">
							<p className="text-xs uppercase tracking-wide text-white/70">Failed Cases</p>
							<p className="font-display text-3xl font-bold mt-1">{pageStats.failed}</p>
						</div>
						<div className="rounded-2xl border border-white/20 bg-white/10 backdrop-blur-sm p-4">
							<p className="text-xs uppercase tracking-wide text-white/70">Avg Viability</p>
							<p className="font-display text-3xl font-bold mt-1">{pageStats.avgViability}</p>
						</div>
					</div>
				</div>
			</section>

			<Card className="border-0 shadow-card">
				<CardContent className="p-5 md:p-6 space-y-5">
					<div className="relative">
						<Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
						<Input
							value={search}
							onChange={(event) => setSearch(event.target.value)}
							placeholder="Search by startup, category, or narrative..."
							className="h-11 pl-10"
						/>
					</div>

					<div className="space-y-3">
						<p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Domain filter</p>
						<div className="flex flex-wrap gap-2">
							{domains.map((domain) => (
								<Button
									key={domain}
									type="button"
									variant={domainFilter === domain ? "default" : "outline"}
									onClick={() => setDomainFilter(domain)}
									className={cn("capitalize", domainFilter === domain && "gradient-primary text-white border-transparent")}
								>
									{domain === "all" ? "All domains" : domain.replace("-", " ")}
								</Button>
							))}
						</div>
					</div>

					<div className="space-y-3">
						<p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Outcome filter</p>
						<div className="flex flex-wrap gap-2">
							{OUTCOME_FILTERS.map((filterOption) => (
								<Button
									key={filterOption.value}
									type="button"
									variant={outcomeFilter === filterOption.value ? "default" : "outline"}
									onClick={() => setOutcomeFilter(filterOption.value)}
									className={cn(outcomeFilter === filterOption.value && "gradient-primary text-white border-transparent")}
								>
									{filterOption.label}
								</Button>
							))}
						</div>
					</div>
				</CardContent>
			</Card>

			{filteredDocuments.length === 0 ? (
				<Card className="border-0 shadow-card">
					<CardContent className="p-8 text-center">
						<p className="text-sm text-muted-foreground">
							No startup cards matched your current filters. Try a different search phrase or reset the filters.
						</p>
					</CardContent>
				</Card>
			) : (
				<div className="grid gap-6 lg:grid-cols-2">
					{filteredDocuments.map((doc) => {
						const isExpanded = Boolean(expanded[doc.dataId]);

						return (
							<Card key={doc.dataId} className="border-0 shadow-card overflow-hidden bg-card">
								<div className={cn("h-1.5", OUTCOME_TOP_BAR_CLASS[doc.analysis.outcome])} />

								<CardHeader className="space-y-4 pb-0">
									<div className="flex items-start justify-between gap-4">
										<div>
											<CardTitle className="font-display text-xl leading-tight">{doc.metadata.title}</CardTitle>
											<CardDescription className="mt-1 text-sm">{doc.metadata.category}</CardDescription>
										</div>
										<Badge className={OUTCOME_BADGE_CLASS[doc.analysis.outcome]}>{doc.analysis.outcomeLabel}</Badge>
									</div>

									<div className="flex flex-wrap gap-2">
										<Badge variant="outline" className="bg-muted/40">
											<Globe2 className="h-3.5 w-3.5 mr-1" />
											{doc.metadata.domain}
										</Badge>
										<Badge variant="outline" className="bg-muted/40">
											<MapPin className="h-3.5 w-3.5 mr-1" />
											{doc.metadata.region}
										</Badge>
										<Badge variant="outline" className="bg-muted/40">
											<Building2 className="h-3.5 w-3.5 mr-1" />
											{doc.metadata.stage}
										</Badge>
										<Badge variant="outline" className="bg-muted/40">
											confidence: {doc.metadata.confidence}
										</Badge>
									</div>
								</CardHeader>

								<CardContent className="space-y-5 pt-5">
									<p className="text-sm text-muted-foreground leading-relaxed">{doc.content.overview}</p>

									<div className="grid grid-cols-2 gap-3">
										<div className="rounded-xl border bg-emerald-50/60 p-3">
											<p className="text-xs text-muted-foreground uppercase tracking-wide">Market Access</p>
											<p className="text-lg font-bold text-emerald-700 mt-1">{doc.analysis.scorecard.marketAccess}</p>
										</div>
										<div className="rounded-xl border bg-blue-50/60 p-3">
											<p className="text-xs text-muted-foreground uppercase tracking-wide">Regulatory Fit</p>
											<p className="text-lg font-bold text-blue-700 mt-1">{doc.analysis.scorecard.regulatoryReadiness}</p>
										</div>
										<div className="rounded-xl border bg-orange-50/60 p-3">
											<p className="text-xs text-muted-foreground uppercase tracking-wide">Trust Adoption</p>
											<p className="text-lg font-bold text-orange-700 mt-1">{doc.analysis.scorecard.trustAdoption}</p>
										</div>
										<div className="rounded-xl border bg-violet-50/60 p-3">
											<p className="text-xs text-muted-foreground uppercase tracking-wide">Economic Durability</p>
											<p className="text-lg font-bold text-violet-700 mt-1">{doc.analysis.scorecard.economicDurability}</p>
										</div>
									</div>

									<div className="rounded-xl bg-muted/40 p-4 space-y-2">
										<p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Key takeaway</p>
										<p className="text-sm leading-relaxed">{doc.content.keyTakeaway}</p>
									</div>

									<div className="flex flex-wrap gap-2">
										{doc.analysis.keyFactors.map((factor) => (
											<Badge key={factor} variant="outline" className="bg-background/80 max-w-full whitespace-normal text-left">
												{factor}
											</Badge>
										))}
									</div>

									<Button
										type="button"
										variant="ghost"
										className="w-full justify-between border border-dashed"
										onClick={() => toggleExpanded(doc.dataId)}
									>
										<span>{isExpanded ? "Hide deep analysis" : "Expand deep analysis"}</span>
										{isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
									</Button>

									{isExpanded && (
										<div className="pt-1 border-t space-y-4 animate-fade-in">
											<div className="grid gap-4 md:grid-cols-2">
												<AnalysisList
													title="Strengths"
													icon={<ShieldCheck className="h-4 w-4 text-emerald-700" />}
													items={doc.analysis.strengths}
													tone="green"
												/>
												<AnalysisList
													title="Weaknesses"
													icon={<TriangleAlert className="h-4 w-4 text-rose-700" />}
													items={doc.analysis.weaknesses}
													tone="rose"
												/>
												<AnalysisList
													title="Opportunities"
													icon={<TrendingUp className="h-4 w-4 text-blue-700" />}
													items={doc.analysis.opportunities}
													tone="blue"
												/>
												<AnalysisList
													title="Threats"
													icon={<Users className="h-4 w-4 text-amber-700" />}
													items={doc.analysis.threats}
													tone="amber"
												/>
											</div>

											<div className="rounded-xl border bg-background/70 p-4 space-y-3">
												<h4 className="text-sm font-semibold flex items-center gap-2">
													<Target className="h-4 w-4 text-primary" />
													Analysis narrative
												</h4>
												<p className="text-sm text-muted-foreground leading-relaxed">{doc.content.marketDynamics}</p>
												<p className="text-sm text-muted-foreground leading-relaxed">{doc.content.executionNarrative}</p>
												<p className="text-sm text-muted-foreground leading-relaxed">{doc.content.outcomeNarrative}</p>
											</div>

											<div className="rounded-xl border bg-background/70 p-4 space-y-3">
												<h4 className="text-sm font-semibold flex items-center gap-2">
													<DollarSign className="h-4 w-4 text-primary" />
													Recommended next moves
												</h4>
												<ul className="space-y-2">
													{doc.analysis.recommendations.map((recommendation) => (
														<li
															key={recommendation}
															className="text-sm text-muted-foreground leading-relaxed flex gap-2"
														>
															<span className="text-primary mt-0.5">•</span>
															<span>{recommendation}</span>
														</li>
													))}
												</ul>
											</div>
										</div>
									)}
								</CardContent>
							</Card>
						);
					})}
				</div>
			)}
		</div>
	);
}
