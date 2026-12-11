package ca.sait.campusfix;

import java.sql.ResultSet;
import java.sql.SQLException;

public record RepairRequest(String id, String title, String description, String building, String room,
    String priority, String status, String reporterId, String assigneeId, String repairNote,
    String publicSummary, boolean repairComplete, String verificationNote, int revision, java.time.Instant updatedAt) {
    static RepairRequest from(ResultSet rs, int row) throws SQLException {
        return new RepairRequest(rs.getString("request_id"), rs.getString("title"), rs.getString("description"),
            rs.getString("building"), rs.getString("room"), rs.getString("priority"), rs.getString("status"),
            rs.getString("reporter_id"), rs.getString("assignee_id"), rs.getString("repair_note"),
            rs.getString("public_summary"), rs.getBoolean("repair_complete"), rs.getString("verification_note"), rs.getInt("revision"), rs.getTimestamp("updated_at").toInstant());
    }
    public boolean visibleTo(Actor actor) {
        return actor.role().equals("Dispatcher") || (actor.role().equals("Reporter") && reporterId.equals(actor.id()))
            || (actor.role().equals("Technician") && actor.id().equals(assigneeId));
    }
    RepairRequest change(String nextStatus, String nextRoom, String nextPriority, String nextAssignee,
        String notes, String summary, boolean complete, String verification) {
        return new RepairRequest(id,title,description,building,nextRoom,nextPriority,nextStatus,reporterId,nextAssignee,
            notes,summary,complete,verification,revision+1,java.time.Instant.now());
    }
}
