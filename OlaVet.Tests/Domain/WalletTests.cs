using FluentAssertions;
using OlaVet.Domain.Entities;
using OlaVet.Domain.Enums;

namespace OlaVet.Tests.Domain;

public class WalletTests
{
    private static readonly DateTime At = new(2026, 1, 5, 5, 0, 0, DateTimeKind.Utc);

    private static PetOwner Owner(decimal balance)
    {
        var owner = new PetOwner { PetOwnerId = 7, OwnerName = "Ann" };
        if (balance > 0)
        {
            owner.TopUp(balance, "Opening balance", At);
        }

        return owner;
    }

    [Fact]
    public void EveryChange_WritesALedgerRow_AndTheBalanceIsTheirSum()
    {
        var owner = Owner(1000);
        var payment = new VetPayment { PetOwnerId = 7, Amount = 600 };

        owner.Pay(600, "Vet appointment", At);
        owner.Refund(payment, "Refund", At);

        owner.WalletTransactions.Select(t => (t.Type, t.Amount, t.BalanceAfter)).Should().Equal(
            (WalletTransactionType.TopUp, 1000m, 1000m),
            (WalletTransactionType.Payment, -600m, 400m),
            (WalletTransactionType.Refund, 600m, 1000m));
        owner.Wallet.Should().Be(owner.WalletTransactions.Sum(t => t.Amount));
        payment.RefundedAt.Should().Be(At);
    }

    [Fact]
    public void PayingMoreThanTheBalance_Throws()
    {
        var owner = Owner(100);

        owner.CanAfford(101).Should().BeFalse();
        owner.Invoking(o => o.Pay(101, "Too much", At)).Should().Throw<InvalidOperationException>();
        owner.Wallet.Should().Be(100);
    }

    [Fact]
    public void APayment_IsRefundedOnce_AndOnlyToItsOwner()
    {
        var owner = Owner(0);
        var payment = new StorePayment { PetOwnerId = 7, Amount = 250 };

        owner.Refund(payment, "Refund", At).Should().NotBeNull();
        owner.Refund(payment, "Refund again", At).Should().BeNull();
        owner.Wallet.Should().Be(250);

        new PetOwner { PetOwnerId = 8 }.Invoking(o => o.Refund(new LabPayment { PetOwnerId = 7, Amount = 1 }, "Wrong owner", At))
            .Should().Throw<InvalidOperationException>();
    }
}
