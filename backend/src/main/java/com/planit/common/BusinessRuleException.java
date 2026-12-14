package com.planit.common;

/**
 * Levée quand une demande est bien formée mais enfreint une règle métier
 * (pilote non qualifié, visite médicale expirée, dates incohérentes…).
 * Traduite en HTTP 422 par {@link GlobalExceptionHandler}.
 */
public class BusinessRuleException extends RuntimeException {

    public BusinessRuleException(String message) {
        super(message);
    }
}
