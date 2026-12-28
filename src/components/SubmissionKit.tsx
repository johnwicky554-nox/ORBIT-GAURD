import React, { useState } from 'react';
import { Copy, Check, Printer } from 'lucide-react';
import { OFFICIAL_SUBMISSION_INFO } from '../data/cdmData';

/**
 * Camp Submission Kit implementing Sections 05 & 06 of the
 * 3rd BSCF National Astronomy Camp-26 Secondary Starter Pack:
 * Mandatory caption generator + fillable printable 1-Page Project Sheet.
 */
export const SubmissionKit: React.FC = () => {
  const [teamName, setTeamName] = useState('Team Orbit Shield');
  const [toolName, setToolName] = useState('Meghna Guard');
  const [repoUrl, setRepoUrl] = useState('');
  const [presenters, setPresenters] = useState('');
  const [aiDisclosure, setAiDisclosure] = useState(
    'React, TypeScript, Tailwind CSS, Three.js (procedural WebGL models & canvas textures), Lucide Icons.'
  );
  const [decisionSummary, setDecisionSummary] = useState(
    'Flags AMBER-HOLD when Pc > 10⁻⁴ and error bubble exceeds predicted miss distance, provided a fresh radar pass arrives ≥2 h before the burn upload cutoff. Recomputes Pc after radar refinement; recommends ΔV burn only if risk stays > 10⁻⁴, saving propellant (~2 months mission life) and protecting the Southern Bangladesh flood-mapping pass.'
  );
  const [assumptions, setAssumptions] = useState(
    'Uses a simplified 2D circular Gaussian collision model calibrated to CDM-2026-884 (8.5 × 10⁻⁴) and a linear along-track ΔV offset. Does not ingest live Space-Track TLEs, atmospheric drag shifts, or secondary debris screening.'
  );
  const [copied, setCopied] = useState(false);

  const generatedCaption = OFFICIAL_SUBMISSION_INFO.captionTemplate(teamName, toolName);

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(generatedCaption);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="submission" className="max-w-[1380px] mx-auto px-4 sm:px-6 py-12 border-t border-[#1e293b]">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            04. Camp Submission &amp; Disclosure Kit
          </p>
          <h2 className="mt-1 text-2xl font-semibold text-white tracking-tight">
            1-Page Project Sheet &amp; Caption Template
          </h2>
          <p className="mt-1 text-sm text-slate-400 max-w-2xl">
            Prepared directly from {OFFICIAL_SUBMISSION_INFO.eventTitle} · {OFFICIAL_SUBMISSION_INFO.group}.
            Submission deadline: <strong className="text-slate-200">{OFFICIAL_SUBMISSION_INFO.deadline}</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#131a27] border border-[#1e293b] rounded-md hover:border-cyan-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print / Save PDF Sheet</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Fillable 1-Page Project Sheet */}
        <div className="lg:col-span-7 print-sheet bg-[#0e131d] border border-[#1e293b] rounded-lg p-6">
          <div className="flex items-center justify-between border-b border-[#1e293b] pb-3 mb-5">
            <h3 className="text-base font-semibold text-white">
              Team &amp; Project Overview (Track A: Working Prototype)
            </h3>
            <span className="text-xs font-mono text-slate-400">CDM-2026-884</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <label className="block">
              <span className="text-xs text-slate-400">Team Name</span>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="mt-1 w-full bg-[#090d16] border border-[#1e293b] rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-400">Tool / Solution Name</span>
              <input
                type="text"
                value={toolName}
                onChange={(e) => setToolName(e.target.value)}
                className="mt-1 w-full bg-[#090d16] border border-[#1e293b] rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm mt-4">
            <label className="block">
              <span className="text-xs text-slate-400">GitHub Repo URL (Track A)</span>
              <input
                type="text"
                placeholder="https://github.com/your-team/meghna-guard"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                className="mt-1 w-full bg-[#090d16] border border-[#1e293b] rounded-md px-3 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-400">Stage Presenters (5–6 names)</span>
              <input
                type="text"
                placeholder="Name 1, Name 2, Name 3, Name 4, Name 5"
                value={presenters}
                onChange={(e) => setPresenters(e.target.value)}
                className="mt-1 w-full bg-[#090d16] border border-[#1e293b] rounded-md px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </label>
          </div>

          <label className="block mt-4">
            <span className="text-xs text-slate-400">How Your Tool Decides (3–4 lines)</span>
            <textarea
              rows={3}
              value={decisionSummary}
              onChange={(e) => setDecisionSummary(e.target.value)}
              className="mt-1 w-full bg-[#090d16] border border-[#1e293b] rounded-md px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </label>

          <label className="block mt-4">
            <span className="text-xs text-slate-400">Key Assumptions &amp; Limits</span>
            <textarea
              rows={2}
              value={assumptions}
              onChange={(e) => setAssumptions(e.target.value)}
              className="mt-1 w-full bg-[#090d16] border border-[#1e293b] rounded-md px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </label>

          <label className="block mt-4">
            <span className="text-xs text-slate-400">AI, Code &amp; Design Tools Used</span>
            <textarea
              rows={2}
              value={aiDisclosure}
              onChange={(e) => setAiDisclosure(e.target.value)}
              className="mt-1 w-full bg-[#090d16] border border-[#1e293b] rounded-md px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
            />
          </label>
        </div>

        {/* Right: Mandatory Social Caption Generator */}
        <div className="lg:col-span-5 bg-[#0e131d] border border-[#1e293b] rounded-lg p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[#1e293b] pb-3 mb-4">
              <h3 className="text-base font-semibold text-white">
                Mandatory Video Caption Template
              </h3>
              <span className="text-xs font-mono text-slate-400">
                {OFFICIAL_SUBMISSION_INFO.socialHandle}
              </span>
            </div>
            <p className="text-xs text-slate-400 mb-3">
              Copy this exact formatted caption for your 60–90 s Instagram / Facebook reel submission.
              Remember to attach the official AstroCamp intro logo &amp; outro pack from the camp starter kit.
            </p>
            <pre className="bg-[#090d16] border border-[#1e293b] rounded-md p-4 text-xs font-mono text-slate-200 whitespace-pre-wrap leading-relaxed">
              {generatedCaption}
            </pre>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 pt-4 border-t border-[#1e293b]">
            <span className="text-[11px] font-mono text-slate-400">
              Updates live with Team &amp; Tool name
            </span>
            <button
              type="button"
              onClick={handleCopyCaption}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-cyan-500 text-slate-950 rounded-md hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Caption'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
