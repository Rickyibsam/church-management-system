export type ModuleKey =
  | "dashboard" | "churches" | "team" | "staff" | "members" | "families" | "certificates"
  | "documents" | "attendance" | "ministries" | "events" | "pastoral"
  | "finance" | "donations" | "donationTypes" | "assets" | "reports" | "settings" | "notifications" | "support"
  | "sunday_school" | "welfare";

export type CertificateType =
  | "marriage" | "birth" | "death" | "baptism" | "family"
  | "membership" | "dedication" | "confirmation" | "ordination" | "transfer";

export type WorkflowStatus =
  | "draft" | "documents_pending" | "submitted" | "under_review"
  | "approved" | "issued" | "rejected" | "cancelled" | "superseded";

export interface ChurchProfile {
  id: string;
  name: string;
  country: string;
  currency: string;
  timezone: string;
}