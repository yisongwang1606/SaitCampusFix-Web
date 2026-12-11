package ca.sait.campusfix;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

public final class WorkflowRules {
    private WorkflowRules() {}
    public record Change(RepairRequest request, String action, boolean isPublic, String publicEvent) {}

    static String text(Map<String,Object> draft, String key, int max, boolean required, Map<String,String> fields) {
        Object value=draft.get(key);
        if (value != null && !(value instanceof String)) { fields.put(key,"Enter text for this field."); return ""; }
        String result=value == null ? "" : ((String)value).trim();
        if (required && result.isEmpty()) fields.put(key,"This field is required.");
        if (result.length() > max) fields.put(key,"Use no more than " + max + " characters.");
        return result;
    }
    static boolean flag(Map<String,Object> draft, String key, Map<String,String> fields) {
        Object value=draft.get(key);
        if (value != null && !(value instanceof Boolean)) fields.put(key,"Use a true or false confirmation.");
        return Boolean.TRUE.equals(value);
    }
    static void checked(Map<String,String> fields) {
        if (!fields.isEmpty()) throw ApiException.validation("Check the required fields and repair evidence. Your typed values are kept.",fields);
    }

    public static Change transition(RepairRequest r, Actor actor, String type, Map<String,Object> d, Set<String> technicians) {
        if (!r.visibleTo(actor)) throw ApiException.missing();
        Map<String,String> fields=new LinkedHashMap<>();
        switch (type) {
            case "close" -> {
                if (!actor.role().equals("Dispatcher") || !r.status().equals("Ready for review")) throw ApiException.forbidden();
                String note=text(d,"note",1200,true,fields);
                if (!flag(d,"evidence",fields)) fields.put("evidence","Confirm that you reviewed the repair evidence.");
                if (!flag(d,"identity",fields)) fields.put("identity","Confirm the request ID and location.");
                if (r.room().isBlank()) fields.put("location","The room is missing. Keep this request open and correct its location.");
                if (!r.repairComplete() || r.repairNote().isBlank()) fields.put("repair","Repair evidence is incomplete. The technician must finish the check.");
                if (r.publicSummary().isBlank()) fields.put("summary","The public summary is missing. Ask the technician to complete it.");
                checked(fields);
                return new Change(r.change("Closed",r.room(),r.priority(),r.assigneeId(),r.repairNote(),r.publicSummary(),true,note),"Repair verified and closed",true,null);
            }
            case "reopen" -> {
                if (!actor.role().equals("Dispatcher") || !r.status().equals("Closed")) throw ApiException.forbidden();
                String reason=text(d,"reason",1200,true,fields); checked(fields);
                return new Change(r.change("Assigned",r.room(),r.priority(),r.assigneeId(),r.repairNote(),r.publicSummary(),false,r.verificationNote()),"Reopened: " + reason,false,"Request reopened for further repair");
            }
            case "repair", "ready" -> {
                if (!actor.role().equals("Technician") || !Set.of("Assigned","Ready for review").contains(r.status())) throw ApiException.forbidden();
                boolean ready=type.equals("ready");
                String notes=text(d,"repairNote",2000,true,fields);
                String summary=text(d,"publicSummary",1200,ready,fields);
                boolean complete=flag(d,"repairComplete",fields);
                if (ready && !complete) fields.put("repairComplete","Complete the repair and repeat check first.");
                checked(fields);
                return new Change(r.change(ready ? "Ready for review" : r.status(),r.room(),r.priority(),r.assigneeId(),notes,summary,complete,r.verificationNote()),ready ? "Repair sent for dispatcher review" : "Repair notes updated",ready,null);
            }
            case "assign" -> {
                if (!actor.role().equals("Dispatcher") || r.status().equals("Closed")) throw ApiException.forbidden();
                String technician=text(d,"assigneeId",32,true,fields);
                if (!technicians.contains(technician)) fields.put("assigneeId","Choose a valid technician.");
                String priority=text(d,"priority",16,true,fields);
                if (!Set.of("High","Normal","Low").contains(priority)) fields.put("priority","Choose a priority.");
                String room=text(d,"room",100,true,fields); checked(fields);
                boolean reassigned=r.status().equals("Unassigned") || !technician.equals(r.assigneeId());
                return new Change(r.change(reassigned ? "Assigned" : r.status(),room,priority,technician,r.repairNote(),r.publicSummary(),reassigned ? false : r.repairComplete(),r.verificationNote()),"Assignment, location and priority reviewed",true,null);
            }
            default -> throw ApiException.validation("Unknown request action.",Map.of("type","Choose a supported action."));
        }
    }
}
