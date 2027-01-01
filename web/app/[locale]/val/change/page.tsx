import ValScreen, { API, R, ID_COL } from "@/components/w6/ValScreen";

// PG-VAL-CHANGE (M21, Station 6C-3). Change control: submit and decide. Self-approval is refused (SoD in wf6_val_change_decide, 0059).
export default function ValChangePage() {
  return (
    <ValScreen
      config={{
        route: "/val/change",
        lists: [
          {
            title: { ar: "طلبات التغيير", en: "Change requests" },
            endpoint: `${API}/changes`,
            empty: { ar: "لا توجد طلبات تغيير مسجلة حالياً.", en: "No change requests are recorded." },
            cols: [
              { key: "title", label: { ar: "العنوان", en: "Title" } },
              { key: "status", label: { ar: "الحالة", en: "Status" }, ltr: true },
              { key: "requested_by", label: { ar: "مقدّم الطلب", en: "Requested by" }, ltr: true },
              { key: "approved_by", label: { ar: "المُعتمِد", en: "Approved by" }, ltr: true },
              { key: "implemented_at", label: { ar: "تاريخ التنفيذ", en: "Implemented at" }, ltr: true },
              { key: "created_at", label: { ar: "أُنشئ", en: "Created" }, ltr: true },
              ID_COL,
            ],
          },
        ],
        writes: [
          {
            title: { ar: "تقديم طلب تغيير", en: "Submit a change request" },
            endpoint: `${API}/changes`,
            roles: R.changeSubmit,
            submit: { ar: "تقديم الطلب", en: "Submit request" },
            fields: [
              { name: "title", label: { ar: "عنوان التغيير", en: "Change title" }, required: true },
              { name: "reason", label: { ar: "سبب التغيير", en: "Reason" }, required: true },
              { name: "impact", label: { ar: "تقييم الأثر", en: "Impact assessment" }, required: true },
              { name: "risk", label: { ar: "تقييم المخاطر", en: "Risk assessment" }, required: true },
            ],
          },
          {
            title: { ar: "قرار طلب تغيير", en: "Decide a change request" },
            endpoint: `${API}/changes/{id}/decision`,
            roles: R.changeDecide,
            pathParam: { label: { ar: "معرّف طلب التغيير", en: "Change request ID" }, placeholder: "UUID" },
            submit: { ar: "تسجيل القرار", en: "Record decision" },
            note: { ar: "لا يجوز لمقدّم الطلب اعتماده بنفسه (SoD).", en: "The requester cannot approve their own request (SoD)." },
            fields: [
              {
                name: "decision",
                label: { ar: "القرار", en: "Decision" },
                type: "select",
                required: true,
                options: [
                  { value: "Approved", label: { ar: "اعتماد", en: "Approve" } },
                  { value: "Rejected", label: { ar: "رفض", en: "Reject" } },
                ],
              },
            ],
          },
        ],
        gaps: [
          {
            id: "GAP-6C3-13",
            ar: "تسجيل implemented_at وإغلاق التغيير غير مخدوم بواجهة API؛ وحظر النشر دون change control معتمد (AT-28) لا يُفرض من هذه الشاشة.",
            en: "Recording implemented_at and closing a change is not served by the API; blocking a release without an approved change control (AT-28) is not enforced from this screen.",
          },
        ],
      }}
    />
  );
}
