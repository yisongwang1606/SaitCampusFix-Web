package ca.sait.campusfix;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class ApiException extends RuntimeException {
    final HttpStatus status;
    final String code;
    final Map<String, String> fields;
    final Map<String, Object> latest;
    public ApiException(HttpStatus status, String code, String message, Map<String,String> fields, Map<String,Object> latest) {
        super(message); this.status=status; this.code=code; this.fields=fields; this.latest=latest;
    }
    public static ApiException validation(String message, Map<String,String> fields) {
        return new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, "VALIDATION", message, fields, null);
    }
    public static ApiException forbidden() {
        return new ApiException(HttpStatus.FORBIDDEN, "ACCESS", "This action is not available to your current demo role.", Map.of(), null);
    }
    public static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "ACCESS", "This request is not available in your current demo role.", Map.of(), null);
    }
}
