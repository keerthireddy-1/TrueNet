
import React, { useEffect, useState } from 'react';
import {
  Search,
  RefreshCw,
  ClipboardList,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Link2,
  Globe,
  Phone,
  FileText,
  Network,
  UserRound
} from 'lucide-react';

import {
  fetchCitizenReports,
  fetchCitizenReport,
  fetchCitizenReportAnalysis,
  updateCitizenReportStatus,
  linkCitizenReportToCase,
  fetchCases,
  CitizenReport,
  ReportAnalysis,
  ReportStatus
} from '../services/api';

import { CaseDetail } from '../types/api';

const statusLabels: Record<ReportStatus, string> = {
  PENDING_REVIEW: 'Pending Review',
  UNDER_REVIEW: 'Under Review',
  LINKED_TO_CASE: 'Linked to Case',
  DISMISSED: 'Dismissed'
};

const statusStyles: Record<ReportStatus, string> = {
  PENDING_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
  UNDER_REVIEW: 'bg-blue-50 text-blue-700 border-blue-200',
  LINKED_TO_CASE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DISMISSED: 'bg-slate-100 text-slate-600 border-slate-200'
};

const formatDate = (value: string) => {
  if (!value) return 'Date unavailable';

  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
};

const EntitySection: React.FC<{
  title: string;
  icon: React.ReactNode;
  values?: any[];
}> = ({ title, icon, values }) => {
  if (!values || values.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-center gap-2 mb-3 text-slate-700">
        {icon}
        <h4 className="text-sm font-semibold">{title}</h4>
        <span className="ml-auto text-xs text-slate-400">
          {values.length}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {values.map((value, index) => (
          <span
            key={`${String(value)}-${index}`}
            className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium break-all"
          >
            {String(value)}
          </span>
        ))}
      </div>
    </div>
  );
};

export const CitizenReportsPage: React.FC = () => {
  const [reports, setReports] = useState<CitizenReport[]>([]);
  const [cases, setCases] = useState<CaseDetail[]>([]);
  const [selectedReport, setSelectedReport] =
    useState<CitizenReport | null>(null);
  const [analysis, setAnalysis] = useState<ReportAnalysis | null>(null);

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [selectedCaseId, setSelectedCaseId] = useState('');

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadReports = async () => {
    setLoading(true);
    setError('');

    try {
      const [reportResult, caseResult] = await Promise.all([
        fetchCitizenReports(),
        fetchCases()
      ]);

      setReports(reportResult.reports || []);
      setCases(caseResult || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load reports'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const openReport = async (reportId: string) => {
    setSelectedReport(null);
    setAnalysis(null);
    setDetailLoading(true);
    setActionMessage('');

    try {
      const [report, reportAnalysis] = await Promise.all([
        fetchCitizenReport(reportId),
        fetchCitizenReportAnalysis(reportId)
      ]);

      setSelectedReport(report);
      setAnalysis(reportAnalysis);
      setSelectedCaseId(report.case_id || '');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to open report'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusChange = async (status: ReportStatus) => {
    if (!selectedReport) return;

    setActionLoading(true);
    setActionMessage('');

    try {
      const updated = await updateCitizenReportStatus(
        selectedReport.report_id,
        status
      );

      setSelectedReport(updated);
      setReports(previous =>
        previous.map(report =>
          report.report_id === updated.report_id ? updated : report
        )
      );

      setActionMessage('Report status updated successfully.');
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : 'Status update failed'
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleLinkCase = async () => {
    if (!selectedReport || !selectedCaseId) {
      setActionMessage('Please select an investigation case.');
      return;
    }

    setActionLoading(true);
    setActionMessage('');

    try {
      const updated = await linkCitizenReportToCase(
        selectedReport.report_id,
        selectedCaseId
      );

      setSelectedReport(updated);
      setReports(previous =>
        previous.map(report =>
          report.report_id === updated.report_id ? updated : report
        )
      );

      setActionMessage('Report successfully linked to the investigation case.');
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : 'Unable to link case'
      );
    } finally {
      setActionLoading(false);
    }
  };

  const filteredReports = reports.filter(report => {
    const matchesStatus =
      filterStatus === 'ALL' || report.status === filterStatus;

    const searchText = search.toLowerCase();

    const matchesSearch =
      report.report_id.toLowerCase().includes(searchText) ||
      (report.complaint_description || '').toLowerCase().includes(searchText) ||
      (report.article_url || '').toLowerCase().includes(searchText);

    return matchesStatus && matchesSearch;
  });

  const pendingCount = reports.filter(
    report => report.status === 'PENDING_REVIEW'
  ).length;

  const underReviewCount = reports.filter(
    report => report.status === 'UNDER_REVIEW'
  ).length;

  const linkedCount = reports.filter(
    report => report.status === 'LINKED_TO_CASE'
  ).length;

  const entities = analysis?.extracted_entities || {};

  return (
    <div className="p-6 lg:p-8 space-y-6 min-h-full">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-blue-600 text-xs font-bold uppercase tracking-wider mb-2">
            <ClipboardList className="w-4 h-4" />
            TrueNet Intelligence
          </div>

          <h1 className="text-2xl font-bold text-slate-900">
            Citizen Reports
          </h1>

          <p className="text-sm text-slate-500 mt-1">
            Review public submissions, examine extracted entities and
            associate reports with existing investigations.
          </p>
        </div>

        <button
          onClick={loadReports}
          disabled={loading}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Reports
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Reports"
          value={reports.length}
          icon={<ClipboardList className="w-5 h-5" />}
        />

        <SummaryCard
          label="Pending Review"
          value={pendingCount}
          icon={<Clock3 className="w-5 h-5" />}
          color="amber"
        />

        <SummaryCard
          label="Under Review"
          value={underReviewCount}
          icon={<AlertTriangle className="w-5 h-5" />}
          color="blue"
        />

        <SummaryCard
          label="Linked to Cases"
          value={linkedCount}
          icon={<CheckCircle2 className="w-5 h-5" />}
          color="emerald"
        />
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Main layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">

        {/* Reports inbox */}
        <section className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">

          <div className="p-5 border-b border-slate-100">
            <h2 className="font-bold text-slate-900">Report Inbox</h2>
            <p className="text-xs text-slate-500 mt-1">
              {reports.length} submitted report(s)
            </p>

            <div className="relative mt-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search report ID or description..."
                className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-blue-400"
              />
            </div>

            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="w-full mt-3 px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white outline-none"
            >
              <option value="ALL">All statuses</option>
              <option value="PENDING_REVIEW">Pending Review</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="LINKED_TO_CASE">Linked to Case</option>
              <option value="DISMISSED">Dismissed</option>
            </select>
          </div>

          <div className="max-h-[720px] overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Loading citizen reports...
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="p-10 text-center">
                <ClipboardList className="w-9 h-9 mx-auto text-slate-300 mb-3" />
                <p className="text-sm font-semibold text-slate-600">
                  No reports found
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Try another search or status filter.
                </p>
              </div>
            ) : (
              filteredReports.map(report => (
                <button
                  key={report.report_id}
                  onClick={() => openReport(report.report_id)}
                  className={`w-full text-left p-5 hover:bg-slate-50 transition-colors ${
                    selectedReport?.report_id === report.report_id
                      ? 'bg-blue-50/70 border-l-4 border-blue-600'
                      : 'border-l-4 border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-blue-700">
                      {report.report_id}
                    </span>

                    <span
                      className={`text-[10px] px-2 py-1 rounded-full border font-semibold ${
                        statusStyles[report.status]
                      }`}
                    >
                      {statusLabels[report.status]}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-slate-800 mt-3 line-clamp-2">
                    {report.complaint_description}
                  </p>

                  <div className="flex items-center justify-between mt-3 text-xs text-slate-400">
                    <span>{formatDate(report.created_at)}</span>
                    <span>
                      {report.case_id
                        ? `Case: ${report.case_id}`
                        : 'Not linked'}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>

        {/* Report details */}
        <section className="xl:col-span-7 space-y-5">

          {detailLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-400">
              Loading report details and analysis...
            </div>
          ) : !selectedReport ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <FileText className="w-12 h-12 mx-auto text-slate-300 mb-4" />
              <h3 className="font-bold text-slate-700">
                Select a citizen report
              </h3>
              <p className="text-sm text-slate-400 mt-2">
                Select a report from the inbox to inspect its details,
                model output and extracted entities.
              </p>
            </div>
          ) : (
            <>
              {/* Report details */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-bold text-blue-600">
                      {selectedReport.report_id}
                    </p>
                    <h2 className="text-lg font-bold text-slate-900 mt-1">
                      Report Details
                    </h2>
                  </div>

                  <span
                    className={`w-fit text-xs px-3 py-1.5 rounded-full border font-semibold ${
                      statusStyles[selectedReport.status]
                    }`}
                  >
                    {statusLabels[selectedReport.status]}
                  </span>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400 font-bold mb-2">
                    Complaint Description
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {selectedReport.complaint_description}
                  </p>
                </div>

                {selectedReport.article_url && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400 font-bold mb-2">
                      Article URL
                    </p>
                    <a
                      href={selectedReport.article_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm text-blue-600 break-all inline-flex items-center gap-2"
                    >
                      {selectedReport.article_url}
                      <ExternalLink className="w-3 h-3 flex-shrink-0" />
                    </a>
                  </div>
                )}

                {selectedReport.article_text && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-400 font-bold mb-2">
                      Submitted Article Text
                    </p>
                    <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {selectedReport.article_text}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                  <div>
                    <p className="text-xs text-slate-400 mb-1">Submitted</p>
                    <p className="text-sm font-medium text-slate-700">
                      {formatDate(selectedReport.created_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400 mb-1">Reporter Contact</p>
                    <p className="text-sm font-medium text-slate-700">
                      {selectedReport.reporter_contact || 'Not provided'}
                    </p>
                  </div>
                </div>
              </div>

              {/* AI analysis */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Network className="w-5 h-5 text-blue-600" />
                  <h3 className="font-bold text-slate-900">
                    AI Analysis
                  </h3>
                </div>

                {analysis && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="rounded-xl bg-slate-50 p-4">
                        <p className="text-xs text-slate-400 font-semibold mb-2">
                          MODEL PREDICTION
                        </p>
                        <p className="text-sm font-bold text-slate-800">
                          {analysis.prediction || 'Not available'}
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-4">
                        <p className="text-xs text-slate-400 font-semibold mb-2">
                          MODEL CONFIDENCE
                        </p>
                        <p className="text-xl font-bold text-slate-800">
                          {analysis.confidence !== null &&
                          analysis.confidence !== undefined
                            ? `${(analysis.confidence * 100).toFixed(1)}%`
                            : 'Not available'}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-xl p-3 mt-4 leading-relaxed">
                      <AlertTriangle className="w-4 h-4 inline mr-2" />
                      {analysis.disclaimer}
                    </p>

                    {/* Extracted entities */}
                    <div className="mt-5 space-y-3">
                      <h4 className="font-bold text-sm text-slate-800">
                        Extracted Entities
                      </h4>

                      <EntitySection
                        title="Phone Numbers"
                        icon={<Phone className="w-4 h-4" />}
                        values={entities.phone_numbers}
                      />

                      <EntitySection
                        title="Websites"
                        icon={<Globe className="w-4 h-4" />}
                        values={entities.websites}
                      />

                      <EntitySection
                        title="Organisations"
                        icon={<UserRound className="w-4 h-4" />}
                        values={entities.organisations}
                      />

                      <EntitySection
                        title="Bank Accounts"
                        icon={<FileText className="w-4 h-4" />}
                        values={entities.bank_accounts}
                      />

                      <EntitySection
                        title="Persons"
                        icon={<UserRound className="w-4 h-4" />}
                        values={entities.persons}
                      />

                      <EntitySection
                        title="Vehicles"
                        icon={<FileText className="w-4 h-4" />}
                        values={entities.vehicles}
                      />

                      <EntitySection
                        title="Locations"
                        icon={<Globe className="w-4 h-4" />}
                        values={entities.locations}
                      />
                    </div>

                    {/* Graph matches */}
                    <div className="mt-6">
                      <h4 className="font-bold text-sm text-slate-800 mb-3">
                        Existing Graph Matches
                      </h4>

                      {analysis.graph_matches.length === 0 ? (
                        <div className="p-4 bg-slate-50 rounded-xl text-sm text-slate-500">
                          No matching graph nodes were returned for this report.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {analysis.graph_matches.map((match, index) => (
                            <div
                              key={`${match.graph_node_id}-${index}`}
                              className="p-3 border border-slate-200 rounded-xl"
                            >
                              <p className="font-semibold text-sm text-slate-800">
                                {match.graph_node_label}
                              </p>
                              <p className="text-xs text-slate-500 mt-1">
                                Matched {match.entity_kind}: {match.report_entity}
                              </p>
                              <p className="text-xs text-slate-400 mt-1">
                                Node ID: {match.graph_node_id}
                              </p>
                              {match.cases?.length > 0 && (
                                <p className="text-xs text-blue-600 mt-1">
                                  Related cases: {match.cases.join(', ')}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Investigator actions */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
                <div>
                  <h3 className="font-bold text-slate-900">
                    Investigator Actions
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Update the review status or associate this submission
                    with an existing investigation.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-2">
                    UPDATE REPORT STATUS
                  </label>

                  <select
                    value={selectedReport.status}
                    disabled={actionLoading}
                    onChange={e =>
                      handleStatusChange(e.target.value as ReportStatus)
                    }
                    className="w-full px-3 py-3 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="PENDING_REVIEW">Pending Review</option>
                    <option value="UNDER_REVIEW">Under Review</option>
                    <option value="LINKED_TO_CASE">Linked to Case</option>
                    <option value="DISMISSED">Dismissed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-2">
                    LINK TO EXISTING CASE
                  </label>

                  <select
                    value={selectedCaseId}
                    onChange={e => setSelectedCaseId(e.target.value)}
                    disabled={actionLoading}
                    className="w-full px-3 py-3 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="">Select an investigation case</option>

                    {cases.map(item => (
                      <option key={item.case_id} value={item.case_id}>
                        {item.case_id} — {item.title}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={handleLinkCase}
                    disabled={!selectedCaseId || actionLoading}
                    className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold disabled:opacity-50"
                  >
                    <Link2 className="w-4 h-4" />
                    {actionLoading ? 'Processing...' : 'Link Report to Case'}
                  </button>

                  {selectedReport.case_id && (
                    <p className="text-xs text-emerald-700 mt-3">
                      Currently linked to {selectedReport.case_id}
                    </p>
                  )}
                </div>

                {actionMessage && (
                  <p className="text-xs text-blue-700 bg-blue-50 p-3 rounded-lg">
                    {actionMessage}
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

const SummaryCard: React.FC<{
  label: string;
  value: number;
  icon: React.ReactNode;
  color?: 'amber' | 'blue' | 'emerald';
}> = ({ label, value, icon, color }) => {
  const colors = {
    amber: 'bg-amber-50 text-amber-600',
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600'
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <span className={`p-2 rounded-xl ${color ? colors[color] : 'bg-slate-100 text-slate-600'}`}>
          {icon}
        </span>
      </div>
      <p className="text-2xl font-bold text-slate-900 mt-3">{value}</p>
    </div>
  );
};

export default CitizenReportsPage;
