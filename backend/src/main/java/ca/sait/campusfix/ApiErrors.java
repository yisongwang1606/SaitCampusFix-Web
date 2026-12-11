package ca.sait.campusfix;

import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiErrors {
    private static final Logger log=LoggerFactory.getLogger(ApiErrors.class);
    @ExceptionHandler(ApiException.class)
    ResponseEntity<Map<String,Object>> api(ApiException e) {
        Map<String,Object> body=new LinkedHashMap<>();
        body.put("message",e.getMessage()); body.put("code",e.code); body.put("fields",e.fields);
        if (e.latest != null) body.put("latest",e.latest);
        return ResponseEntity.status(e.status).body(body);
    }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Map<String,Object>> invalid(MethodArgumentNotValidException e) {
        Map<String,String> fields=new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(f -> fields.putIfAbsent(f.getField(),f.getDefaultMessage()));
        return api(ApiException.validation("Check the required fields. Your typed values are kept.",fields));
    }
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<Map<String,Object>> malformed() {
        return ResponseEntity.badRequest().body(Map.of("message","The submitted JSON has invalid field types or format.","code","VALIDATION","fields",Map.of()));
    }
    @ExceptionHandler(DataAccessException.class)
    ResponseEntity<Map<String,Object>> database(DataAccessException e) {
        log.error("Database operation failed ({})",e.getClass().getSimpleName());
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("message","The database operation did not complete. Your draft is kept. Reload before retrying.","code","SAVE","fields",Map.of()));
    }
}
