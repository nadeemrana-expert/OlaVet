// =============================================
// File: OlaVet.Domain/Common/ExpressionExtensions.cs
// Combines query predicates so EF Core can still translate the result to SQL.
// =============================================

using System.Linq.Expressions;

namespace OlaVet.Domain.Common;

public static class ExpressionExtensions
{
    /// <summary>Both predicates must hold.</summary>
    public static Expression<Func<T, bool>> And<T>(this Expression<Func<T, bool>> left, Expression<Func<T, bool>> right) =>
        Combine(left, right, Expression.AndAlso);

    /// <summary>Either predicate holds.</summary>
    public static Expression<Func<T, bool>> Or<T>(this Expression<Func<T, bool>> left, Expression<Func<T, bool>> right) =>
        Combine(left, right, Expression.OrElse);

    // The two lambdas have their own parameter objects; the right one's body is rewritten to use the left one's,
    // so the result is a single lambda (Expression.Invoke would not translate to SQL).
    private static Expression<Func<T, bool>> Combine<T>(Expression<Func<T, bool>> left, Expression<Func<T, bool>> right,
        Func<Expression, Expression, BinaryExpression> combine)
    {
        var parameter = left.Parameters[0];
        var rightBody = new ReplaceParameter(right.Parameters[0], parameter).Visit(right.Body);
        return Expression.Lambda<Func<T, bool>>(combine(left.Body, rightBody), parameter);
    }

    private sealed class ReplaceParameter(ParameterExpression from, ParameterExpression to) : ExpressionVisitor
    {
        protected override Expression VisitParameter(ParameterExpression node) => node == from ? to : base.VisitParameter(node);
    }
}
