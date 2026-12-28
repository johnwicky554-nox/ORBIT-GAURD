import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { DATA_DICTIONARY, FACT_SHEET_ITEMS } from '../data/cdmData';

export const GlossaryAndFacts: React.FC = () => {
  const [query, setQuery] = useState('');

  const filteredGlossary = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DATA_DICTIONARY;
    return DATA_DICTIONARY.filter(
      (entry) =>
        entry.term.toLowerCase().includes(q) ||
        (entry.acronym && entry.acronym.toLowerCase().includes(q)) ||
        entry.meaning.toLowerCase().includes(q) ||
        entry.cdmExample.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <section id="glossary" className="max-w-[1380px] mx-auto px-4 sm:px-6 py-12 border-t border-[#1e293b]">
      <div className="mb-8">
        <p className="text-xs font-mono text-cyan-400">
          03. Orbital Safety Knowledge Base
        </p>
        <h2 className="mt-1 text-2xl font-semibold text-white tracking-tight">
          Space Debris Fact Sheet &amp; Data Dictionary
        </h2>
        <p className="mt-1 text-sm text-slate-400 max-w-2xl">
          Every close-approach alert term and physical constraint behind Meghna-Sat 1’s fuel-saving decisions.
        </p>
      </div>

      {/* Fact Sheet 4-Column Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
        {FACT_SHEET_ITEMS.map((item, idx) => (
          <div
            key={item.id}
            className="bg-[#0e131d] border border-[#1e293b] rounded-lg p-5 flex flex-col justify-between"
          >
            <div>
              <div className="text-xs font-mono text-slate-400">
                Fact 0{idx + 1} · {item.metricHighlight}
              </div>
              <h3 className="mt-2 text-base font-semibold text-white leading-snug">
                {item.title}
              </h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                {item.body}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Searchable Glossary Table */}
      <div className="bg-[#0e131d] border border-[#1e293b] rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#1e293b]">
          <div>
            <h3 className="text-base font-semibold text-white">Plain-Language Data Dictionary</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Official CDM terminology translated for fast operational decisions.
            </p>
          </div>
          <label className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search term (e.g. TCA, Pc, ΔV)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-[#090d16] border border-[#1e293b] rounded-md pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#1e293b] text-xs font-mono text-slate-400 bg-[#090d16]">
                <th className="py-3 px-5 font-medium whitespace-nowrap">Field / Term</th>
                <th className="py-3 px-5 font-medium">Plain-Language Meaning</th>
                <th className="py-3 px-5 font-medium">CDM-2026-884 Example</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#162032]">
              {filteredGlossary.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 px-5 text-center text-sm text-slate-400">
                    No glossary terms match “{query}”.
                  </td>
                </tr>
              ) : (
                filteredGlossary.map((entry) => (
                  <tr key={entry.term} className="hover:bg-[#131a27]/70 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-white whitespace-nowrap">
                      {entry.term}
                      {entry.acronym ? (
                        <span className="ml-2 text-xs font-mono text-cyan-400">
                          {entry.acronym}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-5 text-slate-300 leading-relaxed max-w-lg">
                      {entry.meaning}
                    </td>
                    <td className="py-3.5 px-5 text-xs font-mono text-slate-300 max-w-sm">
                      {entry.cdmExample}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
