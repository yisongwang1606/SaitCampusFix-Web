package ca.sait.campusfix;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class WorkflowRulesTest {
    private final Actor dispatcher=new Actor("DISP-01","Dispatcher","Demo","DD");
    private final Set<String> technicians=Set.of("TECH-03");
    private final Map<String,Object> confirm=Map.of("evidence",true,"identity",true,"note","Independently checked.");
    private RepairRequest ready(boolean complete,String summary,String room) {
        return new RepairRequest("FIX-0001","Hinge","Loose hinge","North Annex",room,"High","Ready for review","REP-001","TECH-03","Repaired and checked.",summary,complete,"",1,java.time.Instant.EPOCH);
    }
    @Test void completeRepairCloses() {
        var next=WorkflowRules.transition(ready(true,"Repair complete.","B-214A"),dispatcher,"close",confirm,technicians).request();
        assertEquals("Closed",next.status()); assertEquals(2,next.revision());
    }
    @Test void incompleteCheckIsBlocked() { assertThrows(ApiException.class,() -> WorkflowRules.transition(ready(false,"Summary","B-214A"),dispatcher,"close",confirm,technicians)); }
    @Test void missingSummaryIsBlocked() { assertThrows(ApiException.class,() -> WorkflowRules.transition(ready(true,"","B-214A"),dispatcher,"close",confirm,technicians)); }
    @Test void missingLocationIsBlocked() { assertThrows(ApiException.class,() -> WorkflowRules.transition(ready(true,"Summary",""),dispatcher,"close",confirm,technicians)); }
    @Test void missingConfirmationAndInvalidBooleanAreBlocked() {
        assertThrows(ApiException.class,() -> WorkflowRules.transition(ready(true,"Summary","Room"),dispatcher,"close",Map.of("evidence","true","identity",true,"note","Checked"),technicians));
    }
    @Test void reporterCannotClose() { assertThrows(ApiException.class,() -> WorkflowRules.transition(ready(true,"Summary","Room"),new Actor("REP-001","Reporter","Demo","RD"),"close",confirm,technicians)); }
    @Test void technicianCannotClose() { assertThrows(ApiException.class,() -> WorkflowRules.transition(ready(true,"Summary","Room"),new Actor("TECH-03","Technician","Demo","TD"),"close",confirm,technicians)); }
    @Test void otherTechnicianCannotReadOrUpdate() { assertFalse(ready(true,"Summary","Room").visibleTo(new Actor("TECH-02","Technician","Demo","TD"))); }
    @Test void reopenPreservesEvidenceAndAssignment() {
        var closed=WorkflowRules.transition(ready(true,"Summary","Room"),dispatcher,"close",confirm,technicians).request();
        var reopened=WorkflowRules.transition(closed,dispatcher,"reopen",Map.of("reason","Issue recurred."),technicians).request();
        assertEquals("Assigned",reopened.status()); assertEquals("TECH-03",reopened.assigneeId()); assertEquals(closed.repairNote(),reopened.repairNote()); assertFalse(reopened.repairComplete());
    }
    @Test void readyRequiresCompletedRepair() { assertThrows(ApiException.class,() -> WorkflowRules.transition(ready(false,"Summary","Room"),new Actor("TECH-03","Technician","Demo","TD"),"ready",Map.of("repairNote","Adjusted","publicSummary","Done","repairComplete",false),technicians)); }
}
